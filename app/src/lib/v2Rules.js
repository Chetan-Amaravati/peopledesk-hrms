import { eachDayOfInterval, isValid, parseISO } from 'date-fns';
import { getMonthDays, summarizeAttendance } from './attendance.js';
import { calculateLeaveBalances, countLeaveDays, LEAVE_TYPES } from './leave.js';

export const ALL_LEAVE_TYPES = ['CL', 'SL', 'EL', 'LOP', 'COMP'];

export const ALL_LEAVE_TYPE_NAMES = {
  CL: 'Casual Leave',
  SL: 'Sick Leave',
  EL: 'Earned Leave',
  LOP: 'Loss of Pay',
  COMP: 'Comp-Off',
};

/**
 * Returns true if the given YYYY-MM payroll cycle is locked (Processed or Paid).
 */
export function isPayrollMonthLocked(payrollRuns = {}, monthStr = '2026-11') {
  const status = payrollRuns?.[monthStr] || 'Draft';
  return status === 'Processed' || status === 'Paid';
}

/**
 * Returns all YYYY-MM month keys touched by an inclusive date interval.
 */
export function getMonthsTouchedByRange(fromDateStr, toDateStr) {
  if (!fromDateStr || !toDateStr) return [];
  const start = parseISO(fromDateStr);
  const end = parseISO(toDateStr);
  if (!isValid(start) || !isValid(end) || start > end) return [];

  const set = new Set();
  for (const d of eachDayOfInterval({ start, end })) {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    set.add(`${yyyy}-${mm}`);
  }
  return Array.from(set);
}

/**
 * Counts working/leave days between two dates excluding configured weekly-off days (default Sunday = 0)
 * and company holidays, supporting half-day (0.5).
 */
export function countLeaveDaysV2(
  fromDateStr,
  toDateStr,
  { isHalfDay = false, holidays = [], weeklyOffDays = [0] } = {}
) {
  if (!fromDateStr || !toDateStr) return 0;
  const start = parseISO(fromDateStr);
  const end = parseISO(toDateStr);
  if (!isValid(start) || !isValid(end) || start > end) return 0;

  const holidayDates = new Set(holidays.map((h) => h.date));
  const days = eachDayOfInterval({ start, end });
  const chargeableDays = days.filter((d) => {
    if (weeklyOffDays.includes(d.getDay())) return false;
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    return !holidayDates.has(iso);
  }).length;

  if (chargeableDays === 0) return 0;
  if (isHalfDay && fromDateStr === toDateStr) return 0.5;
  return chargeableDays;
}

/**
 * Returns leave days currently reserved by pending requests (Pending, Pending_Manager, Pending_HR).
 */
export function getPendingReservedDays(empId, leaveType, leaves = [], ignoreRequestId = null) {
  let reserved = 0;
  for (const req of leaves) {
    if (req.id === ignoreRequestId) continue;
    if (req.empId !== empId || req.type !== leaveType) continue;
    if (
      req.status === 'Pending' ||
      req.status === 'Pending_Manager' ||
      req.status === 'Pending_HR'
    ) {
      reserved += Number(req.days ?? (req.isHalfDay ? 0.5 : countLeaveDays(req.from, req.to)));
    }
  }
  return reserved;
}

/**
 * Checks whether a date range overlaps with any active (Approved or Pending) request for the employee.
 */
export function findOverlappingLeave(empId, fromDateStr, toDateStr, leaves = [], ignoreRequestId = null) {
  if (!empId || !fromDateStr || !toDateStr) return null;
  for (const req of leaves) {
    if (req.id === ignoreRequestId) continue;
    if (req.empId !== empId) continue;
    if (req.status === 'Rejected' || req.status === 'Cancelled') continue;
    if (fromDateStr <= req.to && toDateStr >= req.from) {
      return req;
    }
  }
  return null;
}

/**
 * Finds department/team peers who already have Approved or Pending leave on overlapping dates.
 */
export function findTeammatesOnLeave(empId, fromDateStr, toDateStr, employees = [], leaves = []) {
  if (!empId || !fromDateStr || !toDateStr) return [];
  const target = employees.find((e) => e.id === empId);
  if (!target) return [];

  const peerIds = new Set(
    employees
      .filter(
        (e) =>
          e.id !== empId &&
          (e.department === target.department ||
            (target.managerId && e.managerId === target.managerId))
      )
      .map((e) => e.id)
  );

  const matches = [];
  for (const req of leaves) {
    if (!peerIds.has(req.empId)) continue;
    if (req.status === 'Rejected' || req.status === 'Cancelled') continue;
    if (fromDateStr <= req.to && toDateStr >= req.from) {
      const peer = employees.find((e) => e.id === req.empId);
      matches.push({
        empId: req.empId,
        name: peer?.name || req.empId,
        from: req.from,
        to: req.to,
        type: req.type,
        status: req.status,
      });
    }
  }
  return matches;
}

/**
 * Validates leave request with pending-balance reservation, overlap blocking,
 * LOP negative-balance exception, and payroll month-lock protection.
 */
export function validateLeaveRequestV2(
  request,
  {
    leaves = [],
    leaveUsedTillOct = {},
    settings = {},
    holidays = [],
    payrollRuns = {},
    ignoreRequestId = null,
  } = {}
) {
  const errors = {};
  if (!request.empId) errors.empId = 'Select an employee';
  if (!ALL_LEAVE_TYPES.includes(request.type)) errors.type = 'Select a leave type';
  if (!request.from) errors.from = 'Start date is required';
  if (!request.to) errors.to = 'End date is required';
  if (!request.reason?.trim()) errors.reason = 'Reason is required';
  if (request.isHalfDay && request.from !== request.to) {
    errors.to = 'Half-day leave must start and end on the same day';
  }

  const days = countLeaveDaysV2(request.from, request.to, {
    isHalfDay: Boolean(request.isHalfDay),
    holidays,
  });

  if (request.from && request.to && request.from > request.to) {
    errors.to = 'End date cannot be before start date';
  } else if (request.from && request.to && days === 0) {
    errors.to = 'Selected range falls only on weekly offs or holidays';
  }

  const touchedMonths = getMonthsTouchedByRange(request.from, request.to);
  const lockedMonth = touchedMonths.find((m) => isPayrollMonthLocked(payrollRuns, m));
  if (lockedMonth) {
    errors.lock = `Payroll for ${lockedMonth} is already Processed/Paid and locked`;
  }

  const overlap = findOverlappingLeave(request.empId, request.from, request.to, leaves, ignoreRequestId);
  if (overlap) {
    errors.overlap = `Overlaps with existing ${overlap.type} request (${overlap.from} to ${overlap.to}, ${overlap.status})`;
  }

  let available = 0;
  let pendingReserved = 0;

  if (request.empId && LEAVE_TYPES.includes(request.type)) {
    const base = calculateLeaveBalances(request.empId, leaves, leaveUsedTillOct, settings);
    pendingReserved = getPendingReservedDays(request.empId, request.type, leaves, ignoreRequestId);
    available = Math.max(0, base.balance[request.type] - pendingReserved);

    if (days > available) {
      errors.balance = `Insufficient ${request.type} balance: requested ${days}d, available ${available}d (${pendingReserved}d reserved by pending requests)`;
    }
  } else if (request.type === 'COMP') {
    const compQuota = Number(settings.leaveEntitlement?.COMP ?? 2);
    const usedComp = leaves
      .filter((l) => l.id !== ignoreRequestId && l.empId === request.empId && l.type === 'COMP' && l.status === 'Approved')
      .reduce((acc, l) => acc + Number(l.days ?? countLeaveDays(l.from, l.to)), 0);
    pendingReserved = getPendingReservedDays(request.empId, 'COMP', leaves, ignoreRequestId);
    available = Math.max(0, compQuota - usedComp - pendingReserved);
    if (days > available) {
      errors.balance = `Insufficient Comp-Off balance: requested ${days}d, available ${available}d`;
    }
  } else if (request.type === 'LOP') {
    available = Infinity;
  }

  return {
    valid: Object.keys(errors).length === 0,
    days,
    available,
    pendingReserved,
    errors,
  };
}

/**
 * Prevents anyone from approving or rejecting their own request.
 */
export function canApproveRequest(actorEmpId, targetEmpId) {
  if (!actorEmpId || !targetEmpId) return false;
  return actorEmpId !== targetEmpId;
}

/**
 * Returns all direct + indirect report IDs under a given manager employee ID.
 */
export function getTeamSubtreeIds(employees = [], managerEmpId) {
  if (!managerEmpId) return [];
  const childrenByMgr = {};
  for (const emp of employees) {
    if (!emp.managerId) continue;
    if (!childrenByMgr[emp.managerId]) childrenByMgr[emp.managerId] = [];
    childrenByMgr[emp.managerId].push(emp.id);
  }

  const visited = new Set();
  const queue = [...(childrenByMgr[managerEmpId] || [])];
  while (queue.length > 0) {
    const curr = queue.shift();
    if (visited.has(curr)) continue;
    visited.add(curr);
    for (const childId of childrenByMgr[curr] || []) {
      if (!visited.has(childId)) queue.push(childId);
    }
  }
  return Array.from(visited);
}

/**
 * Checks whether assigning newManagerId to empId creates a circular reporting cycle.
 */
export function wouldCreateManagerCycle(employees = [], empId, newManagerId) {
  if (!newManagerId) return false;
  if (empId === newManagerId) return true;

  const mgrLookup = {};
  for (const emp of employees) {
    mgrLookup[emp.id] = emp.managerId || null;
  }

  let cursor = newManagerId;
  const seen = new Set([empId]);
  while (cursor) {
    if (seen.has(cursor)) return true;
    seen.add(cursor);
    cursor = mgrLookup[cursor] || null;
  }
  return false;
}

/**
 * Computes net working hours and attendance status from check-in/out HH:mm strings and shift settings.
 */
export function computePunchMetrics(
  checkInTime,
  checkOutTime,
  shiftStart = '09:30',
  graceMins = 15,
  breakMins = 0
) {
  const toMins = (hhmm) => {
    if (!hhmm || !hhmm.includes(':')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };

  const inMins = toMins(checkInTime);
  const outMins = toMins(checkOutTime);
  const startMins = toMins(shiftStart) ?? 9 * 60 + 30;

  if (inMins === null) {
    return { workedHours: 0, isLate: false, code: 'A' };
  }

  const isLate = inMins > startMins + graceMins;
  const grossWorked = outMins !== null && outMins > inMins ? outMins - inMins : 0;
  const netWorkedMins = Math.max(0, grossWorked - Math.max(0, Number(breakMins) || 0));
  const workedHours = Number((netWorkedMins / 60).toFixed(2));
  const code = isLate ? 'LP' : 'P';

  return { workedHours, isLate, code };
}

/**
 * Summarizes live "Today" attendance snapshot across a list of employees.
 */
export function computeTodaySnapshot(employees = [], monthAttendanceMap = {}, dayIndex = 13, punchesToday = {}) {
  let present = 0;
  let late = 0;
  let absent = 0;
  let onLeave = 0;
  let pendingCheckIn = 0;
  let activeCheckedIn = 0;

  const activeEmployees = employees.filter((e) => e.status !== 'Exited');

  for (const emp of activeEmployees) {
    const punch = punchesToday[emp.id];
    const code = monthAttendanceMap[emp.id]?.[dayIndex];

    if (punch?.checkInAt) {
      if (!punch.checkOutAt) activeCheckedIn += 1;
      if (punch.isLate || code === 'LP') late += 1;
      else present += 1;
    } else if (code === 'CL' || code === 'SL' || code === 'EL' || code === 'COMP') {
      onLeave += 1;
    } else if (code === 'A' || code === 'LOP') {
      absent += 1;
    } else if (code === 'LP') {
      late += 1;
    } else if (code === 'P') {
      present += 1;
    } else {
      pendingCheckIn += 1;
    }
  }

  return {
    totalActive: activeEmployees.length,
    present,
    late,
    absent,
    onLeave,
    pendingCheckIn,
    activeCheckedIn,
  };
}

/**
 * Generates an attendance summary across any month length (28, 30, or 31 days).
 */
export function summarizeMonthAttendance(employees = [], monthAttendanceMap = {}, monthStr = '2026-11', settings = {}) {
  const daysMeta = getMonthDays(monthStr);
  const byEmployee = {};
  let sumPct = 0;
  let counted = 0;

  for (const emp of employees) {
    const rawRow = monthAttendanceMap[emp.id] || [];
    const normalized = daysMeta.map((d, idx) => rawRow[idx] || (d.isSunday ? 'WO' : 'P'));
    const summary = summarizeAttendance(normalized, settings);
    byEmployee[emp.id] = summary;
    sumPct += summary.attendancePct;
    counted += 1;
  }

  return {
    month: monthStr,
    daysInMonth: daysMeta.length,
    byEmployee,
    avgAttendancePct: counted > 0 ? Number((sumPct / counted).toFixed(1)) : 0,
  };
}

/**
 * Finds employee birthdays and work anniversaries falling in a given month ('01'..'12').
 */
export function getCelebrationsInMonth(employees = [], monthNum = '12', referenceYear = 2026) {
  const birthdays = [];
  const anniversaries = [];

  for (const emp of employees) {
    if (emp.status === 'Exited') continue;
    if (emp.birthday && emp.birthday.slice(5, 7) === monthNum) {
      birthdays.push({
        empId: emp.id,
        name: emp.name,
        department: emp.department,
        date: `${referenceYear}-${monthNum}-${emp.birthday.slice(8, 10)}`,
        kind: 'Birthday',
      });
    }
    if (emp.joiningDate && emp.joiningDate.slice(5, 7) === monthNum) {
      const years = referenceYear - Number(emp.joiningDate.slice(0, 4));
      if (years > 0) {
        anniversaries.push({
          empId: emp.id,
          name: emp.name,
          department: emp.department,
          date: `${referenceYear}-${monthNum}-${emp.joiningDate.slice(8, 10)}`,
          years,
          kind: `${years} yr Anniversary`,
        });
      }
    }
  }

  return {
    birthdays: birthdays.sort((a, b) => a.date.localeCompare(b.date)),
    anniversaries: anniversaries.sort((a, b) => a.date.localeCompare(b.date)),
  };
}

/**
 * Returns the next upcoming company holiday on or after fromIso.
 */
export function getNextHoliday(holidays = [], fromIso = '2026-12-14') {
  const upcoming = holidays
    .filter((h) => h.date >= fromIso)
    .sort((a, b) => a.date.localeCompare(b.date));
  return upcoming[0] || null;
}

