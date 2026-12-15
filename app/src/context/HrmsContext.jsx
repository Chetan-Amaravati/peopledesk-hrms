import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  createInitialMultiCompanyState,
  DEMO_ACCOUNTS,
  TODAY_DAY_INDEX,
  TODAY_ISO,
  TODAY_MONTH,
} from '../data/demoCompanies.js';
import { getMonthDays } from '../lib/attendance.js';
import { getLeaveDayIndicesInMonth } from '../lib/leave.js';
import {
  canApproveRequest,
  computePunchMetrics,
  getMonthsTouchedByRange,
  isPayrollMonthLocked,
  validateLeaveRequestV2,
  wouldCreateManagerCycle,
} from '../lib/v2Rules.js';
import { calculateTotalBreakMinutes } from '../lib/attendanceCalendar.js';

const STORAGE_KEY = 'peopledesk_hrms_v2_state';
const SESSION_STORAGE_KEY = 'peopledesk_hrms_v2_session';
const CHANNEL_NAME = 'peopledesk_hrms_sync';

function loadTabSession() {
  try {
    const storedSession = sessionStorage.getItem(SESSION_STORAGE_KEY);
    return storedSession ? JSON.parse(storedSession) : null;
  } catch {
    return null;
  }
}

function loadRootState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...createInitialMultiCompanyState(), session: loadTabSession() };
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 2 || !parsed.companies?.comp_nexacore) {
      return createInitialMultiCompanyState();
    }

    return { ...parsed, session: loadTabSession() };
  } catch {
    return createInitialMultiCompanyState();
  }
}

function makeAuditEntry(actorLabel, action, record, oldValue, newValue) {
  return {
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    user: actorLabel || 'HR Admin',
    action,
    record,
    oldValue: oldValue ?? '-',
    newValue: newValue ?? '-',
  };
}

function buildDefaultAttendanceForMonth(monthStr, joiningDate) {
  const days = getMonthDays(monthStr);
  return days.map((d) => {
    if (joiningDate && d.iso < joiningDate) return 'NJ';
    if (d.isSunday) return 'WO';
    if (monthStr === TODAY_MONTH && d.iso > TODAY_ISO) return '';
    return 'P';
  });
}

function updateActiveCompany(root, updater) {
  const companyId = root.session?.companyId || root.activeCompanyId || 'comp_nexacore';
  const company = root.companies[companyId];
  if (!company) return root;
  const nextCompany = updater(company, root.session);
  if (nextCompany === company) return root;
  return {
    ...root,
    companies: {
      ...root.companies,
      [companyId]: nextCompany,
    },
  };
}

function hrmsReducer(root, action) {
  const actorLabel = root.session
    ? `${root.session.name} (${root.session.roleLabel})`
    : 'HR Admin';

  switch (action.type) {
    case 'SYNC_EXTERNAL_STATE': {
      const incoming = action.payload;
      if (!incoming || incoming.version !== 2 || !incoming.companies) return root;
      // Preserve current tab's own logged-in session while syncing shared company records!
      return {
        ...incoming,
        session: root.session,
        activeCompanyId: root.session?.companyId || root.activeCompanyId,
      };
    }

    case 'LOGIN_DEMO': {
      const account = action.payload;
      const company = root.companies[account.companyId];
      if (!company) return root;

      const session = {
        email: account.email,
        role: account.role,
        roleLabel: account.roleLabel,
        empId: account.empId,
        name: account.name,
        companyId: account.companyId,
        companyName: company.name,
        loginAt: new Date().toISOString(),
      };

      const nextCompany = {
        ...company,
        auditLog: [
          makeAuditEntry(
            `${account.name} (${account.roleLabel})`,
            'Demo Login',
            account.empId,
            '-',
            `Signed in as ${account.roleLabel}`
          ),
          ...company.auditLog,
        ],
      };

      return {
        ...root,
        activeCompanyId: account.companyId,
        session,
        companies: {
          ...root.companies,
          [account.companyId]: nextCompany,
        },
      };
    }

    case 'LOGOUT': {
      return {
        ...root,
        session: null,
      };
    }

    case 'RESET_DEMO_DATA': {
      const fresh = createInitialMultiCompanyState();
      const targetCompanyId = root.session?.companyId || root.activeCompanyId || 'comp_nexacore';
      const freshCompany = fresh.companies[targetCompanyId];
      fresh.activeCompanyId = targetCompanyId;
      fresh.session = root.session;
      if (freshCompany) {
        fresh.companies[targetCompanyId] = {
          ...freshCompany,
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Reset Demo Data',
              freshCompany.name,
              '-',
              'Restored demo seed defaults'
            ),
            ...freshCompany.auditLog,
          ],
        };
      }
      return fresh;
    }

    case 'SET_ACTIVE_MONTH': {
      const nextMonth = action.payload;
      return updateActiveCompany(root, (c) => ({
        ...c,
        activeMonth: nextMonth,
      }));
    }

    case 'LOG_AUDIT': {
      const { actionName, record, oldValue, newValue } = action.payload;
      return updateActiveCompany(root, (c) => ({
        ...c,
        auditLog: [
          makeAuditEntry(actorLabel, actionName, record, oldValue, newValue),
          ...c.auditLog,
        ],
      }));
    }

    case 'PUNCH_IN': {
      const { empId, timeStr, locationNote } = action.payload;
      return updateActiveCompany(root, (c) => {
        const todayPunches = { ...(c.punchesByDate?.[TODAY_ISO] || {}) };
        if (todayPunches[empId] && !todayPunches[empId].checkOutAt) {
          return c; // One open check-in per employee at a time
        }

        const emp = c.employees.find((e) => e.id === empId);
        const shift = c.shifts?.find((s) => s.id === emp?.shiftId) || c.shifts?.[0];
        const metrics = computePunchMetrics(
          timeStr,
          null,
          shift?.start || '09:30',
          shift?.graceMins ?? 15
        );

        todayPunches[empId] = {
          empId,
          date: TODAY_ISO,
          checkInAt: `${TODAY_ISO}T${timeStr}:00`,
          checkOutAt: null,
          isLate: metrics.isLate,
          workedHours: 0,
          breaks: [],
          locationNote: locationNote || emp?.location || 'Office',
        };

        const decRow = [...(c.attendanceByMonth?.[TODAY_MONTH]?.[empId] || [])];
        if (decRow.length > TODAY_DAY_INDEX) {
          decRow[TODAY_DAY_INDEX] = metrics.code;
        }

        return {
          ...c,
          punchesByDate: {
            ...c.punchesByDate,
            [TODAY_ISO]: todayPunches,
          },
          attendanceByMonth: {
            ...c.attendanceByMonth,
            [TODAY_MONTH]: {
              ...c.attendanceByMonth[TODAY_MONTH],
              [empId]: decRow,
            },
          },
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Check In',
              `${empId} (${TODAY_ISO})`,
              '-',
              `${timeStr} (${metrics.isLate ? 'Late' : 'On time'})`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'TOGGLE_BREAK': {
      const { empId, timeStr } = action.payload;
      return updateActiveCompany(root, (c) => {
        const todayPunches = { ...(c.punchesByDate?.[TODAY_ISO] || {}) };
        const open = todayPunches[empId];
        if (!open || open.checkOutAt) return c;

        const currentBreaks = [...(open.breaks || [])];
        const openIdx = currentBreaks.findIndex((b) => b.startAt && !b.endAt);
        const nowIso = `${TODAY_ISO}T${timeStr}:00`;
        let actionDetail = '';

        if (openIdx >= 0) {
          currentBreaks[openIdx] = { ...currentBreaks[openIdx], endAt: nowIso };
          actionDetail = `Resumed from break at ${timeStr}`;
        } else {
          currentBreaks.push({ startAt: nowIso, endAt: null });
          actionDetail = `Started break at ${timeStr}`;
        }

        todayPunches[empId] = {
          ...open,
          breaks: currentBreaks,
        };

        return {
          ...c,
          punchesByDate: {
            ...c.punchesByDate,
            [TODAY_ISO]: todayPunches,
          },
          auditLog: [
            makeAuditEntry(actorLabel, 'Break Toggle', `${empId} (${TODAY_ISO})`, '-', actionDetail),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'PUNCH_OUT': {
      const { empId, timeStr } = action.payload;
      return updateActiveCompany(root, (c) => {
        const todayPunches = { ...(c.punchesByDate?.[TODAY_ISO] || {}) };
        const open = todayPunches[empId];
        if (!open || open.checkOutAt) return c;

        const inTime = open.checkInAt?.slice(11, 16) || '09:30';
        const outIso = `${TODAY_ISO}T${timeStr}:00`;
        const closedBreaks = (open.breaks || []).map((b) =>
          b.startAt && !b.endAt ? { ...b, endAt: outIso } : b
        );
        const breakMins = calculateTotalBreakMinutes(closedBreaks, outIso);

        const emp = c.employees.find((e) => e.id === empId);
        const shift = c.shifts?.find((s) => s.id === emp?.shiftId) || c.shifts?.[0];
        const metrics = computePunchMetrics(
          inTime,
          timeStr,
          shift?.start || '09:30',
          shift?.graceMins ?? 15,
          breakMins
        );

        todayPunches[empId] = {
          ...open,
          breaks: closedBreaks,
          checkOutAt: outIso,
          workedHours: metrics.workedHours,
        };

        return {
          ...c,
          punchesByDate: {
            ...c.punchesByDate,
            [TODAY_ISO]: todayPunches,
          },
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Check Out',
              `${empId} (${TODAY_ISO})`,
              `In ${inTime}`,
              `Out ${timeStr} (${metrics.workedHours}h · ${breakMins}m break)`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'ADD_EMPLOYEE': {
      const emp = action.payload;
      return updateActiveCompany(root, (c) => {
        const nextAttendanceByMonth = { ...c.attendanceByMonth };
        for (const mKey of Object.keys(nextAttendanceByMonth)) {
          nextAttendanceByMonth[mKey] = {
            ...nextAttendanceByMonth[mKey],
            [emp.id]: buildDefaultAttendanceForMonth(mKey, emp.joiningDate),
          };
        }

        // Every new employee automatically receives leave balances and a salary structure!
        const nextSalaryStructures = {
          ...c.salaryStructures,
          [emp.id]: emp.salaryStructure || {
            basic: 18000,
            hra: 7200,
            conveyance: 1600,
            special: 4500,
            otherDeduction: 0,
          },
        };
        const nextLeaveUsedTillOct = {
          ...c.leaveUsedTillOct,
          [emp.id]: c.leaveUsedTillOct[emp.id] || { CL: 0, SL: 0, EL: 0 },
        };

        const { salaryStructure: _s, ...cleanEmp } = emp;

        return {
          ...c,
          employees: [...c.employees, cleanEmp],
          attendanceByMonth: nextAttendanceByMonth,
          salaryStructures: nextSalaryStructures,
          leaveUsedTillOct: nextLeaveUsedTillOct,
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Add Employee',
              cleanEmp.id,
              '-',
              `${cleanEmp.name} (${cleanEmp.department}) + Leave & Salary initialized`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'UPDATE_EMPLOYEE': {
      const { salaryStructure: updatedSalary, ...updated } = action.payload;
      return updateActiveCompany(root, (c) => {
        const existing = c.employees.find((e) => e.id === updated.id);
        if (
          updated.managerId !== undefined &&
          updated.managerId !== existing?.managerId &&
          wouldCreateManagerCycle(c.employees, updated.id, updated.managerId)
        ) {
          return c;
        }

        const changedFields = existing
          ? Object.keys(updated)
              .filter((k) => existing[k] !== updated[k])
              .map((k) => `${k}: ${existing[k] ?? '-'} -> ${updated[k] ?? '-'}`)
              .join('; ')
          : 'Updated record';

        const monthLocked = isPayrollMonthLocked(c.payrollRuns, c.activeMonth);
        const nextSalaryStructures =
          updatedSalary && !monthLocked
            ? { ...c.salaryStructures, [updated.id]: updatedSalary }
            : c.salaryStructures;

        return {
          ...c,
          employees: c.employees.map((e) => (e.id === updated.id ? { ...e, ...updated } : e)),
          salaryStructures: nextSalaryStructures,
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Edit Employee',
              updated.id,
              existing ? existing.name : '-',
              changedFields || 'No changes'
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'REASSIGN_MANAGER': {
      const { empId, newManagerId } = action.payload;
      return updateActiveCompany(root, (c) => {
        const target = c.employees.find((e) => e.id === empId);
        if (!target) return c;
        if (wouldCreateManagerCycle(c.employees, empId, newManagerId || null)) return c;

        const nextMgr = newManagerId ? c.employees.find((e) => e.id === newManagerId) : null;
        const oldMgrName = target.manager || '-';
        const nextMgrName = nextMgr ? nextMgr.name : '-';
        const nextLevel = nextMgr ? Math.min(4, (nextMgr.level || 2) + 1) : 1;

        return {
          ...c,
          employees: c.employees.map((e) =>
            e.id === empId
              ? {
                  ...e,
                  managerId: nextMgr ? nextMgr.id : null,
                  manager: nextMgrName,
                  level: nextLevel,
                }
              : e
          ),
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Reassign Reporting Manager',
              `${target.name} (${target.id})`,
              oldMgrName,
              nextMgrName
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'IMPORT_EMPLOYEES': {
      const { employees: importedList = [] } = action.payload;
      if (!importedList.length) return root;
      return updateActiveCompany(root, (c) => {
        const nextAttendanceByMonth = { ...c.attendanceByMonth };
        const nextSalaryStructures = { ...c.salaryStructures };
        const nextLeaveUsedTillOct = { ...c.leaveUsedTillOct };
        const cleanImported = [];

        for (const rawEmp of importedList) {
          const { salaryStructure, ...cleanEmp } = rawEmp;
          if (c.employees.some((e) => e.id === cleanEmp.id)) continue;
          cleanImported.push(cleanEmp);

          for (const mKey of Object.keys(nextAttendanceByMonth)) {
            nextAttendanceByMonth[mKey] = {
              ...nextAttendanceByMonth[mKey],
              [cleanEmp.id]: buildDefaultAttendanceForMonth(mKey, cleanEmp.joiningDate),
            };
          }

          nextSalaryStructures[cleanEmp.id] = salaryStructure || {
            basic: 20000,
            hra: 8000,
            conveyance: 1600,
            special: 5000,
            otherDeduction: 0,
          };

          nextLeaveUsedTillOct[cleanEmp.id] = nextLeaveUsedTillOct[cleanEmp.id] || {
            CL: 0,
            SL: 0,
            EL: 0,
          };
        }

        if (!cleanImported.length) return c;

        return {
          ...c,
          employees: [...c.employees, ...cleanImported],
          attendanceByMonth: nextAttendanceByMonth,
          salaryStructures: nextSalaryStructures,
          leaveUsedTillOct: nextLeaveUsedTillOct,
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Bulk Import Employees',
              `${cleanImported.length} record(s)`,
              '-',
              `${cleanImported.map((e) => e.id).slice(0, 4).join(', ')}${cleanImported.length > 4 ? '...' : ''} + Salary & Leave initialized`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'UPDATE_SETTINGS': {
      const nextSettings = action.payload;
      return updateActiveCompany(root, (c) => ({
        ...c,
        settings: nextSettings,
        auditLog: [
          makeAuditEntry(
            actorLabel,
            'Update Settings',
            'Statutory & Policy',
            `PF ${c.settings.pfWageCeiling}, ESI ${c.settings.esiGrossCeiling}`,
            `PF ${nextSettings.pfWageCeiling}, ESI ${nextSettings.esiGrossCeiling}`
          ),
          ...c.auditLog,
        ],
      }));
    }

    case 'SET_ATTENDANCE_CELL': {
      const { empId, dayIndex, newCode, month = null } = action.payload;
      return updateActiveCompany(root, (c) => {
        const targetMonth = month || c.activeMonth;
        if (isPayrollMonthLocked(c.payrollRuns, targetMonth)) return c;

        const monthMap = c.attendanceByMonth[targetMonth] || {};
        const currentRow = monthMap[empId] || [];
        const oldCode = currentRow[dayIndex] ?? '-';
        if (oldCode === newCode) return c;

        const updatedRow = [...currentRow];
        updatedRow[dayIndex] = newCode;

        return {
          ...c,
          attendanceByMonth: {
            ...c.attendanceByMonth,
            [targetMonth]: {
              ...monthMap,
              [empId]: updatedRow,
            },
          },
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Update Attendance',
              `${empId} (${targetMonth} Day ${dayIndex + 1})`,
              oldCode,
              newCode
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'ADD_REGULARIZATION': {
      const reg = action.payload;
      return updateActiveCompany(root, (c) => {
        const targetMonth = reg.isoDate?.slice(0, 7) || c.activeMonth;
        if (isPayrollMonthLocked(c.payrollRuns, targetMonth)) return c;
        return {
          ...c,
          regularizations: [reg, ...c.regularizations],
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Raise Regularization',
              `${reg.empId} (${reg.isoDate || `Day ${reg.day}`})`,
              reg.currentCode,
              `Proposed ${reg.proposedCode} (Pending)`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'RESOLVE_REGULARIZATION': {
      const { id, decision } = action.payload;
      return updateActiveCompany(root, (c, session) => {
        const reg = c.regularizations.find((r) => r.id === id);
        if (!reg) return c;
        if (session?.empId && !canApproveRequest(session.empId, reg.empId)) return c;

        const targetMonth = reg.isoDate?.slice(0, 7) || c.activeMonth;
        if (isPayrollMonthLocked(c.payrollRuns, targetMonth)) return c;

        let nextAttendanceByMonth = c.attendanceByMonth;
        if (decision === 'Approved') {
          const monthMap = c.attendanceByMonth[targetMonth] || {};
          const row = [...(monthMap[reg.empId] || [])];
          row[reg.day - 1] = reg.proposedCode;
          nextAttendanceByMonth = {
            ...c.attendanceByMonth,
            [targetMonth]: {
              ...monthMap,
              [reg.empId]: row,
            },
          };
        }

        return {
          ...c,
          attendanceByMonth: nextAttendanceByMonth,
          regularizations: c.regularizations.map((r) =>
            r.id === id ? { ...r, status: decision } : r
          ),
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Resolve Regularization',
              `${reg.empId} (${targetMonth} Day ${reg.day})`,
              reg.status,
              `${decision} (${reg.currentCode} -> ${reg.proposedCode})`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'ADD_LEAVE': {
      const req = action.payload;
      return updateActiveCompany(root, (c) => {
        const check = validateLeaveRequestV2(req, {
          leaves: c.leaves,
          leaveUsedTillOct: c.leaveUsedTillOct,
          settings: c.settings,
          holidays: c.holidays,
          payrollRuns: c.payrollRuns,
        });
        if (!check.valid) return c;

        const enrichedReq = {
          ...req,
          days: check.days,
          status: req.status || 'Pending_Manager',
        };

        return {
          ...c,
          leaves: [enrichedReq, ...c.leaves],
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Apply Leave',
              `${req.empId} (${req.id})`,
              '-',
              `${req.type} ${req.from} to ${req.to} (${check.days}d)`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'RESOLVE_LEAVE': {
      const { id, status } = action.payload;
      return updateActiveCompany(root, (c, session) => {
        const req = c.leaves.find((l) => l.id === id);
        if (!req) return c;
        if (session?.empId && !canApproveRequest(session.empId, req.empId)) return c;

        const touched = getMonthsTouchedByRange(req.from, req.to);
        if (touched.some((m) => isPayrollMonthLocked(c.payrollRuns, m))) return c;

        // Multi-step approval: Manager approves -> Pending_HR; HR Admin approves -> Approved
        let nextStatus = status;
        if (status === 'Approved' && session?.role === 'manager' && req.status === 'Pending_Manager') {
          nextStatus = 'Pending_HR';
        }

        // Re-verify leave balance & overlaps cleanly inside the transaction on final approval
        if (nextStatus === 'Approved') {
          const check = validateLeaveRequestV2(req, {
            leaves: c.leaves,
            leaveUsedTillOct: c.leaveUsedTillOct,
            settings: c.settings,
            holidays: c.holidays,
            payrollRuns: c.payrollRuns,
            ignoreRequestId: req.id,
          });
          if (!check.valid) return c;
        }

        let nextAttendanceByMonth = c.attendanceByMonth;
        if (nextStatus === 'Approved') {
          const updatedMonths = { ...c.attendanceByMonth };
          for (const mKey of touched) {
            const monthMap = { ...(updatedMonths[mKey] || {}) };
            const indices = getLeaveDayIndicesInMonth(req.from, req.to, mKey);
            if (indices.length > 0 && monthMap[req.empId]) {
              const updatedRow = [...monthMap[req.empId]];
              for (const idx of indices) {
                if (updatedRow[idx] !== 'WO' && updatedRow[idx] !== 'NJ') {
                  updatedRow[idx] = req.type === 'LOP' ? 'A' : req.type;
                }
              }
              monthMap[req.empId] = updatedRow;
              updatedMonths[mKey] = monthMap;
            }
          }
          nextAttendanceByMonth = updatedMonths;
        }

        return {
          ...c,
          attendanceByMonth: nextAttendanceByMonth,
          leaves: c.leaves.map((l) =>
            l.id === id
              ? {
                  ...l,
                  status: nextStatus,
                  managerApprovedBy:
                    nextStatus === 'Pending_HR' ? session?.empId || l.managerApprovedBy : l.managerApprovedBy,
                }
              : l
          ),
          auditLog: [
            makeAuditEntry(actorLabel, 'Leave Decision', `${req.empId} (${req.id})`, req.status, nextStatus),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'CANCEL_LEAVE': {
      const { id } = action.payload;
      return updateActiveCompany(root, (c) => {
        const req = c.leaves.find((l) => l.id === id);
        if (!req || req.status === 'Cancelled' || req.status === 'Rejected') return c;

        const touched = getMonthsTouchedByRange(req.from, req.to);
        if (touched.some((m) => isPayrollMonthLocked(c.payrollRuns, m))) return c;

        let nextAttendanceByMonth = c.attendanceByMonth;
        if (req.status === 'Approved') {
          const updatedMonths = { ...c.attendanceByMonth };
          for (const mKey of touched) {
            const monthMap = { ...(updatedMonths[mKey] || {}) };
            const indices = getLeaveDayIndicesInMonth(req.from, req.to, mKey);
            if (indices.length > 0 && monthMap[req.empId]) {
              const updatedRow = [...monthMap[req.empId]];
              for (const idx of indices) {
                if (updatedRow[idx] === req.type || (req.type === 'LOP' && updatedRow[idx] === 'A')) {
                  updatedRow[idx] = 'P';
                }
              }
              monthMap[req.empId] = updatedRow;
              updatedMonths[mKey] = monthMap;
            }
          }
          nextAttendanceByMonth = updatedMonths;
        }

        return {
          ...c,
          attendanceByMonth: nextAttendanceByMonth,
          leaves: c.leaves.map((l) => (l.id === id ? { ...l, status: 'Cancelled' } : l)),
          auditLog: [
            makeAuditEntry(actorLabel, 'Cancel Leave', `${req.empId} (${req.id})`, req.status, 'Cancelled'),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'ADD_HOLIDAY': {
      const hol = action.payload;
      return updateActiveCompany(root, (c) => ({
        ...c,
        holidays: [...(c.holidays || []), hol].sort((a, b) => a.date.localeCompare(b.date)),
        auditLog: [
          makeAuditEntry(actorLabel, 'Add Holiday', hol.name, '-', `${hol.date} (${hol.location})`),
          ...c.auditLog,
        ],
      }));
    }

    case 'DELETE_HOLIDAY': {
      const holId = action.payload;
      return updateActiveCompany(root, (c) => {
        const target = (c.holidays || []).find((h) => h.id === holId);
        if (!target) return c;
        return {
          ...c,
          holidays: (c.holidays || []).filter((h) => h.id !== holId),
          auditLog: [
            makeAuditEntry(actorLabel, 'Delete Holiday', target.name, target.date, 'Removed'),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'UPDATE_SALARY_STRUCTURE': {
      const { empId, structure } = action.payload;
      return updateActiveCompany(root, (c) => {
        if (isPayrollMonthLocked(c.payrollRuns, c.activeMonth)) return c;
        const oldStruct = c.salaryStructures[empId];
        return {
          ...c,
          salaryStructures: {
            ...c.salaryStructures,
            [empId]: structure,
          },
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Update Salary Structure',
              empId,
              oldStruct ? `Basic ${oldStruct.basic}` : '-',
              `Basic ${structure.basic}, HRA ${structure.hra}`
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'SET_PAYROLL_STATUS': {
      const nextStatus = action.payload;
      return updateActiveCompany(root, (c) => {
        const currStatus = c.payrollRuns[c.activeMonth] || 'Draft';
        return {
          ...c,
          payrollRuns: {
            ...c.payrollRuns,
            [c.activeMonth]: nextStatus,
          },
          auditLog: [
            makeAuditEntry(
              actorLabel,
              'Payroll Status Change',
              `Payroll ${c.activeMonth}`,
              currStatus,
              nextStatus
            ),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'UPDATE_ONBOARDING_DOC': {
      const { employeeId, index, status, remarks } = action.payload;
      return updateActiveCompany(root, (c) => {
        const targetId = employeeId || c.onboarding?.employeeId;
        const currentOnboarding = c.onboardings?.[targetId] || c.onboarding;
        const docs = [...(currentOnboarding?.documents || [])];
        const target = docs[index];
        if (!target) return c;

        const oldStatus = target.status;
        docs[index] = {
          ...target,
          status,
          remarks: remarks !== undefined ? remarks : target.remarks,
          date: status === 'Pending' ? null : TODAY_ISO,
        };
        const updatedRecord = { ...currentOnboarding, documents: docs };

        return {
          ...c,
          onboarding: c.onboarding?.employeeId === targetId ? updatedRecord : c.onboarding,
          onboardings: { ...c.onboardings, [targetId]: updatedRecord },
          auditLog: [
            makeAuditEntry(actorLabel, 'Update Onboarding Document', `${targetId} - ${target.item}`, oldStatus, status),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'UPDATE_INDUCTION_ITEM': {
      const { employeeId, index, status } = action.payload;
      return updateActiveCompany(root, (c) => {
        const targetId = employeeId || c.onboarding?.employeeId;
        const currentOnboarding = c.onboardings?.[targetId] || c.onboarding;
        const induction = [...(currentOnboarding?.induction || [])];
        const target = induction[index];
        if (!target) return c;

        const oldStatus = target.status;
        induction[index] = {
          ...target,
          status,
          date: status === 'Pending' ? null : TODAY_ISO,
        };
        const updatedRecord = { ...currentOnboarding, induction };

        return {
          ...c,
          onboarding: c.onboarding?.employeeId === targetId ? updatedRecord : c.onboarding,
          onboardings: { ...c.onboardings, [targetId]: updatedRecord },
          auditLog: [
            makeAuditEntry(actorLabel, 'Update Induction Activity', `${targetId} - ${target.activity}`, oldStatus, status),
            ...c.auditLog,
          ],
        };
      });
    }

    case 'START_ONBOARDING': {
      const { employeeId, documents, induction } = action.payload;
      const newRecord = { employeeId, documents, induction };
      return updateActiveCompany(root, (c) => ({
        ...c,
        onboarding: newRecord,
        onboardings: { ...c.onboardings, [employeeId]: newRecord },
        auditLog: [
          makeAuditEntry(
            actorLabel,
            'Start Onboarding',
            employeeId,
            '-',
            `Created ${documents.length} document & ${induction.length} induction items`
          ),
          ...c.auditLog,
        ],
      }));
    }

    case 'SELECT_ONBOARDING_EMPLOYEE': {
      const empId = action.payload;
      return updateActiveCompany(root, (c) => {
        const record = c.onboardings?.[empId];
        if (!record) return c;
        return { ...c, onboarding: record };
      });
    }

    case 'MARK_NOTIFICATION_READ': {
      const notifId = action.payload;
      return updateActiveCompany(root, (c) => ({
        ...c,
        notifications: (c.notifications || []).map((n) =>
          n.id === notifId ? { ...n, read: true } : n
        ),
      }));
    }

    case 'MARK_ALL_NOTIFICATIONS_READ': {
      return updateActiveCompany(root, (c) => ({
        ...c,
        notifications: (c.notifications || []).map((n) => ({ ...n, read: true })),
      }));
    }

    default:
      return root;
  }
}

const HrmsContext = createContext(null);

export function HrmsProvider({ children }) {
  const [rootState, rawDispatch] = useReducer(hrmsReducer, undefined, loadRootState);
  const [toast, setToast] = useState(null);
  const channelRef = useRef(null);
  const suppressBroadcastRef = useRef(false);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist to localStorage and broadcast state deltas across open browser tabs
  useEffect(() => {
    const sharedState = { ...rootState, session: null };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sharedState));
      if (rootState.session) {
        sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(rootState.session));
      } else {
        sessionStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota or session storage errors
    }

    if (suppressBroadcastRef.current) {
      suppressBroadcastRef.current = false;
      return;
    }

    try {
      channelRef.current?.postMessage({ type: 'STATE_SYNC', payload: sharedState });
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, [rootState]);

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event.data?.type === 'STATE_SYNC' && event.data?.payload) {
          suppressBroadcastRef.current = true;
          rawDispatch({ type: 'SYNC_EXTERNAL_STATE', payload: event.data.payload });
        }
      };
      return () => {
        ch.close();
        channelRef.current = null;
      };
    }
    return undefined;
  }, []);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          suppressBroadcastRef.current = true;
          rawDispatch({ type: 'SYNC_EXTERNAL_STATE', payload: parsed });
        } catch {
          // ignore malformed sync
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const activeCompanyId = rootState.session?.companyId || rootState.activeCompanyId || 'comp_nexacore';
  const company = rootState.companies[activeCompanyId] || rootState.companies.comp_nexacore;

  const dispatch = useCallback(
    (action) => {
      // Provide immediate user-facing feedback for blocked rules
      if (action.type === 'SET_ATTENDANCE_CELL' || action.type === 'ADD_REGULARIZATION') {
        const m = action.payload?.month || action.payload?.isoDate?.slice(0, 7) || company.activeMonth;
        if (isPayrollMonthLocked(company.payrollRuns, m)) {
          showToast(`Payroll for ${m} is locked — attendance edits are blocked.`, 'error');
          return;
        }
      }
      if (action.type === 'UPDATE_SALARY_STRUCTURE' && isPayrollMonthLocked(company.payrollRuns, company.activeMonth)) {
        showToast(`Payroll for ${company.activeMonth} is locked — salary edits are blocked.`, 'error');
        return;
      }
      if (action.type === 'RESOLVE_LEAVE') {
        const req = company.leaves.find((l) => l.id === action.payload?.id);
        if (req && rootState.session?.empId && !canApproveRequest(rootState.session.empId, req.empId)) {
          showToast('You cannot approve or reject your own leave request.', 'error');
          return;
        }
        if (req) {
          const touched = getMonthsTouchedByRange(req.from, req.to);
          const lockedM = touched.find((m) => isPayrollMonthLocked(company.payrollRuns, m));
          if (lockedM) {
            showToast(`Payroll for ${lockedM} is locked — leave decisions are blocked.`, 'error');
            return;
          }
          if (
            action.payload?.status === 'Approved' &&
            !(rootState.session?.role === 'manager' && req.status === 'Pending_Manager')
          ) {
            const check = validateLeaveRequestV2(req, {
              leaves: company.leaves,
              leaveUsedTillOct: company.leaveUsedTillOct,
              settings: company.settings,
              holidays: company.holidays,
              payrollRuns: company.payrollRuns,
              ignoreRequestId: req.id,
            });
            if (!check.valid) {
              const firstErr = Object.values(check.errors)[0] || 'Balance/overlap constraint failed.';
              showToast(firstErr, 'error');
              return;
            }
            showToast(`Approved leave ${req.id} and synced attendance calendar.`, 'success');
          } else if (
            action.payload?.status === 'Approved' &&
            rootState.session?.role === 'manager' &&
            req.status === 'Pending_Manager'
          ) {
            showToast(`Manager approved ${req.id} — forwarded to HR Admin for final approval.`, 'info');
          } else if (action.payload?.status === 'Rejected') {
            showToast(`Rejected leave request ${req.id} — reserved balance released.`, 'info');
          }
        }
      }
      if (action.type === 'CANCEL_LEAVE') {
        const req = company.leaves.find((l) => l.id === action.payload?.id);
        if (req) {
          const touched = getMonthsTouchedByRange(req.from, req.to);
          const lockedM = touched.find((m) => isPayrollMonthLocked(company.payrollRuns, m));
          if (lockedM) {
            showToast(`Payroll for ${lockedM} is locked — cannot cancel leave.`, 'error');
            return;
          }
          showToast(`Cancelled leave request ${req.id} — balance released.`, 'info');
        }
      }
      if (action.type === 'RESOLVE_REGULARIZATION') {
        const req = company.regularizations.find((r) => r.id === action.payload?.id);
        if (req && rootState.session?.empId && !canApproveRequest(rootState.session.empId, req.empId)) {
          showToast('You cannot approve your own regularization request.', 'error');
          return;
        }
        if (req) {
          const targetMonth = req.isoDate?.slice(0, 7) || company.activeMonth;
          if (isPayrollMonthLocked(company.payrollRuns, targetMonth)) {
            showToast(`Payroll for ${targetMonth} is locked — regularization edits blocked.`, 'error');
            return;
          }
          showToast(`Regularization ${req.id} marked ${action.payload?.decision}.`, 'success');
        }
      }

      if (action.type === 'REASSIGN_MANAGER') {
        const { empId, newManagerId } = action.payload || {};
        if (wouldCreateManagerCycle(company.employees, empId, newManagerId || null)) {
          showToast('Circular reporting blocked: manager cannot report to a subordinate.', 'error');
          return;
        }
      }
      if (action.type === 'UPDATE_EMPLOYEE') {
        const { id, managerId } = action.payload || {};
        const existing = company.employees.find((e) => e.id === id);
        if (
          managerId !== undefined &&
          managerId !== existing?.managerId &&
          wouldCreateManagerCycle(company.employees, id, managerId || null)
        ) {
          showToast('Circular reporting blocked: choose a non-subordinate manager.', 'error');
          return;
        }
      }

      rawDispatch(action);
    },
    [company, rootState.session, showToast]
  );

  // Backward-compatible state projection scoped strictly to the active company
  const state = useMemo(
    () => ({
      ...company,
      company: company.name,
      month: company.activeMonth,
      attendance: company.attendanceByMonth[company.activeMonth] || {},
      payrollStatus: company.payrollRuns[company.activeMonth] || 'Draft',
    }),
    [company]
  );

  const companiesList = useMemo(
    () =>
      Object.values(rootState.companies).map((c) => ({
        id: c.id,
        name: c.name,
        shortCode: c.shortCode,
        city: c.city,
        tagline: c.tagline,
        accentColor: c.accentColor,
        employeeCount: c.employees.length,
      })),
    [rootState.companies]
  );

  const logAudit = useCallback((actionName, record, oldValue, newValue) => {
    rawDispatch({
      type: 'LOG_AUDIT',
      payload: { actionName, record, oldValue, newValue },
    });
  }, []);

  const loginWithCredentials = useCallback((email, password, companyIdFilter = null) => {
    const qEmail = String(email || '').trim().toLowerCase();
    const match = DEMO_ACCOUNTS.find(
      (acc) =>
        acc.email.toLowerCase() === qEmail &&
        acc.password === password &&
        (!companyIdFilter || acc.companyId === companyIdFilter)
    );
    if (!match) return { ok: false, error: 'Invalid demo email or password.' };
    rawDispatch({ type: 'LOGIN_DEMO', payload: match });
    return { ok: true, account: match };
  }, []);

  const loginDemoRole = useCallback((companyId, role) => {
    const match = DEMO_ACCOUNTS.find((acc) => acc.companyId === companyId && acc.role === role);
    if (!match) return { ok: false };
    rawDispatch({ type: 'LOGIN_DEMO', payload: match });
    return { ok: true, account: match };
  }, []);

  const logout = useCallback(() => {
    rawDispatch({ type: 'LOGOUT' });
  }, []);

  const punchIn = useCallback(
    (empId, locationNote) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
        2,
        '0'
      )}`;
      rawDispatch({ type: 'PUNCH_IN', payload: { empId, timeStr, locationNote } });
      showToast(`Checked in at ${timeStr} (${TODAY_ISO}) — synced live across tabs.`, 'success');
    },
    [showToast]
  );

  const punchOut = useCallback(
    (empId) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
        2,
        '0'
      )}`;
      rawDispatch({ type: 'PUNCH_OUT', payload: { empId, timeStr } });
      showToast(`Checked out at ${timeStr} — working hours updated.`, 'success');
    },
    [showToast]
  );

  const toggleBreak = useCallback(
    (empId) => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(
        2,
        '0'
      )}`;
      const open = company.punchesByDate?.[TODAY_ISO]?.[empId];
      const isOnBreak = Boolean((open?.breaks || []).find((b) => b.startAt && !b.endAt));
      rawDispatch({ type: 'TOGGLE_BREAK', payload: { empId, timeStr } });
      showToast(
        isOnBreak ? `Break ended at ${timeStr} — back on shift.` : `Break started at ${timeStr}.`,
        'info'
      );
    },
    [company.punchesByDate, showToast]
  );

  const value = useMemo(
    () => ({
      session: rootState.session,
      activeCompanyId,
      company,
      companiesList,
      state,
      dispatch,
      logAudit,
      loginWithCredentials,
      loginDemoRole,
      logout,
      punchIn,
      punchOut,
      toggleBreak,
      toast,
      showToast,
      dismissToast: () => setToast(null),
      demoAccounts: DEMO_ACCOUNTS,
    }),
    [
      rootState.session,
      activeCompanyId,
      company,
      companiesList,
      state,
      dispatch,
      logAudit,
      loginWithCredentials,
      loginDemoRole,
      logout,
      punchIn,
      punchOut,
      toggleBreak,
      toast,
      showToast,
    ]
  );

  return <HrmsContext.Provider value={value}>{children}</HrmsContext.Provider>;
}

export function useHrms() {
  const ctx = useContext(HrmsContext);
  if (!ctx) {
    throw new Error('useHrms must be used inside HrmsProvider');
  }
  return ctx;
}
