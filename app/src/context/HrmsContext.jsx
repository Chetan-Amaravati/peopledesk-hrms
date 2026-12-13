import React, { createContext, useContext, useEffect, useReducer } from 'react';
import seedData from '../data/seed.json';
import { getMonthDays } from '../lib/attendance.js';
import { getLeaveDayIndicesInMonth } from '../lib/leave.js';

const STORAGE_KEY = 'peopledesk_hrms_state_v1';

function createInitialState() {
  const cloned = JSON.parse(JSON.stringify(seedData));
  return {
    ...cloned,
    onboardings: {
      [cloned.onboarding.employeeId]: cloned.onboarding,
    },
    regularizations: [],
    payrollStatus: 'Draft',
    auditLog: [
      {
        id: 'AUD001',
        timestamp: new Date().toISOString(),
        user: 'HR Admin',
        action: 'Seed Loaded',
        record: 'Workspace',
        oldValue: '-',
        newValue: 'November 2026 demo dataset initialized',
      },
    ],
  };
}

function loadPersistedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.employees) || !parsed.settings) {
      return createInitialState();
    }
    if (!parsed.onboardings && parsed.onboarding) {
      parsed.onboardings = {
        [parsed.onboarding.employeeId]: parsed.onboarding,
      };
    }
    return parsed;
  } catch {
    return createInitialState();
  }
}

function makeAuditEntry(action, record, oldValue, newValue) {
  return {
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    user: 'HR Admin',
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
    return 'P';
  });
}

function hrmsReducer(state, action) {
  switch (action.type) {
    case 'RESET_DEMO_DATA': {
      const fresh = createInitialState();
      fresh.auditLog = [
        makeAuditEntry(
          'Reset Demo Data',
          'Workspace',
          `${state.employees.length} employees`,
          'Restored seed.json defaults'
        ),
        ...fresh.auditLog,
      ];
      return fresh;
    }

    case 'LOG_AUDIT': {
      const { actionName, record, oldValue, newValue } = action.payload;
      return {
        ...state,
        auditLog: [
          makeAuditEntry(actionName, record, oldValue, newValue),
          ...state.auditLog,
        ],
      };
    }

    case 'ADD_EMPLOYEE': {
      const emp = action.payload;
      const attendanceRow = buildDefaultAttendanceForMonth(state.month, emp.joiningDate);
      return {
        ...state,
        employees: [...state.employees, emp],
        attendance: {
          ...state.attendance,
          [emp.id]: attendanceRow,
        },
        auditLog: [
          makeAuditEntry('Add Employee', emp.id, '-', `${emp.name} (${emp.department})`),
          ...state.auditLog,
        ],
      };
    }

    case 'UPDATE_EMPLOYEE': {
      const updated = action.payload;
      const existing = state.employees.find((e) => e.id === updated.id);
      const changedFields = existing
        ? Object.keys(updated)
            .filter((k) => existing[k] !== updated[k])
            .map((k) => `${k}: ${existing[k] ?? '-'} -> ${updated[k] ?? '-'}`)
            .join('; ')
        : 'Updated record';

      return {
        ...state,
        employees: state.employees.map((e) => (e.id === updated.id ? updated : e)),
        auditLog: [
          makeAuditEntry(
            'Edit Employee',
            updated.id,
            existing ? existing.name : '-',
            changedFields || 'No changes'
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'UPDATE_SETTINGS': {
      const nextSettings = action.payload;
      return {
        ...state,
        settings: nextSettings,
        auditLog: [
          makeAuditEntry(
            'Update Settings',
            'Statutory & Policy',
            `PF ceiling ${state.settings.pfWageCeiling}, ESI ceiling ${state.settings.esiGrossCeiling}`,
            `PF ceiling ${nextSettings.pfWageCeiling}, ESI ceiling ${nextSettings.esiGrossCeiling}`
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'SET_ATTENDANCE_CELL': {
      const { empId, dayIndex, newCode } = action.payload;
      const currentRow = state.attendance[empId] || [];
      const oldCode = currentRow[dayIndex] ?? '-';
      if (oldCode === newCode) return state;

      const updatedRow = [...currentRow];
      updatedRow[dayIndex] = newCode;

      return {
        ...state,
        attendance: {
          ...state.attendance,
          [empId]: updatedRow,
        },
        auditLog: [
          makeAuditEntry(
            'Update Attendance',
            `${empId} (Day ${dayIndex + 1})`,
            oldCode,
            newCode
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'ADD_REGULARIZATION': {
      const reg = action.payload;
      return {
        ...state,
        regularizations: [reg, ...state.regularizations],
        auditLog: [
          makeAuditEntry(
            'Raise Regularization',
            `${reg.empId} (Day ${reg.day})`,
            reg.currentCode,
            `Proposed ${reg.proposedCode} (Pending)`
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'RESOLVE_REGULARIZATION': {
      const { id, decision } = action.payload;
      const reg = state.regularizations.find((r) => r.id === id);
      if (!reg) return state;

      let nextAttendance = state.attendance;
      if (decision === 'Approved') {
        const row = [...(state.attendance[reg.empId] || [])];
        row[reg.day - 1] = reg.proposedCode;
        nextAttendance = { ...state.attendance, [reg.empId]: row };
      }

      return {
        ...state,
        attendance: nextAttendance,
        regularizations: state.regularizations.map((r) =>
          r.id === id ? { ...r, status: decision } : r
        ),
        auditLog: [
          makeAuditEntry(
            'Resolve Regularization',
            `${reg.empId} (Day ${reg.day})`,
            reg.status,
            `${decision} (${reg.currentCode} -> ${reg.proposedCode})`
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'ADD_LEAVE': {
      const req = action.payload;
      return {
        ...state,
        leaves: [req, ...state.leaves],
        auditLog: [
          makeAuditEntry(
            'Apply Leave',
            `${req.empId} (${req.id})`,
            '-',
            `${req.type} ${req.from} to ${req.to} (${req.status})`
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'RESOLVE_LEAVE': {
      const { id, status } = action.payload;
      const req = state.leaves.find((l) => l.id === id);
      if (!req) return state;

      let nextAttendance = state.attendance;
      if (status === 'Approved') {
        const indices = getLeaveDayIndicesInMonth(req.from, req.to, state.month);
        if (indices.length > 0 && state.attendance[req.empId]) {
          const updatedRow = [...state.attendance[req.empId]];
          for (const idx of indices) {
            if (updatedRow[idx] !== 'WO' && updatedRow[idx] !== 'NJ') {
              updatedRow[idx] = req.type;
            }
          }
          nextAttendance = { ...state.attendance, [req.empId]: updatedRow };
        }
      }

      return {
        ...state,
        attendance: nextAttendance,
        leaves: state.leaves.map((l) => (l.id === id ? { ...l, status } : l)),
        auditLog: [
          makeAuditEntry('Leave Decision', `${req.empId} (${req.id})`, req.status, status),
          ...state.auditLog,
        ],
      };
    }

    case 'UPDATE_SALARY_STRUCTURE': {
      const { empId, structure } = action.payload;
      const oldStruct = state.salaryStructures[empId];
      return {
        ...state,
        salaryStructures: {
          ...state.salaryStructures,
          [empId]: structure,
        },
        auditLog: [
          makeAuditEntry(
            'Update Salary Structure',
            empId,
            oldStruct ? `Basic ${oldStruct.basic}` : '-',
            `Basic ${structure.basic}, HRA ${structure.hra}`
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'SET_PAYROLL_STATUS': {
      const nextStatus = action.payload;
      return {
        ...state,
        payrollStatus: nextStatus,
        auditLog: [
          makeAuditEntry(
            'Payroll Status Change',
            `Payroll ${state.month}`,
            state.payrollStatus,
            nextStatus
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'UPDATE_ONBOARDING_DOC': {
      const { employeeId, index, status, remarks } = action.payload;
      const targetId = employeeId || state.onboarding?.employeeId;
      const currentOnboarding =
        state.onboardings?.[targetId] || state.onboarding;
      const docs = [...(currentOnboarding?.documents || [])];
      const target = docs[index];
      if (!target) return state;
      const oldStatus = target.status;
      docs[index] = {
        ...target,
        status,
        remarks: remarks !== undefined ? remarks : target.remarks,
        date: status === 'Pending' ? null : new Date().toISOString().slice(0, 10),
      };
      const updatedRecord = {
        ...currentOnboarding,
        documents: docs,
      };
      return {
        ...state,
        onboarding:
          state.onboarding?.employeeId === targetId
            ? updatedRecord
            : state.onboarding,
        onboardings: {
          ...state.onboardings,
          [targetId]: updatedRecord,
        },
        auditLog: [
          makeAuditEntry(
            'Update Onboarding Document',
            `${targetId} - ${target.item}`,
            oldStatus,
            status
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'UPDATE_INDUCTION_ITEM': {
      const { employeeId, index, status } = action.payload;
      const targetId = employeeId || state.onboarding?.employeeId;
      const currentOnboarding =
        state.onboardings?.[targetId] || state.onboarding;
      const induction = [...(currentOnboarding?.induction || [])];
      const target = induction[index];
      if (!target) return state;
      const oldStatus = target.status;
      induction[index] = {
        ...target,
        status,
        date: status === 'Pending' ? null : new Date().toISOString().slice(0, 10),
      };
      const updatedRecord = {
        ...currentOnboarding,
        induction,
      };
      return {
        ...state,
        onboarding:
          state.onboarding?.employeeId === targetId
            ? updatedRecord
            : state.onboarding,
        onboardings: {
          ...state.onboardings,
          [targetId]: updatedRecord,
        },
        auditLog: [
          makeAuditEntry(
            'Update Induction Activity',
            `${targetId} - ${target.activity}`,
            oldStatus,
            status
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'START_ONBOARDING': {
      const { employeeId, documents, induction } = action.payload;
      const newRecord = { employeeId, documents, induction };
      return {
        ...state,
        onboarding: newRecord,
        onboardings: {
          ...state.onboardings,
          [employeeId]: newRecord,
        },
        auditLog: [
          makeAuditEntry(
            'Start Onboarding',
            employeeId,
            '-',
            `Created ${documents.length} document & ${induction.length} induction items`
          ),
          ...state.auditLog,
        ],
      };
    }

    case 'SELECT_ONBOARDING_EMPLOYEE': {
      const empId = action.payload;
      const record = state.onboardings?.[empId];
      if (!record) return state;
      return {
        ...state,
        onboarding: record,
      };
    }

    default:
      return state;
  }
}

const HrmsContext = createContext(null);

export function HrmsProvider({ children }) {
  const [state, dispatch] = useReducer(hrmsReducer, undefined, loadPersistedState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors in restricted browser environments
    }
  }, [state]);

  const logAudit = (actionName, record, oldValue, newValue) => {
    dispatch({
      type: 'LOG_AUDIT',
      payload: { actionName, record, oldValue, newValue },
    });
  };

  return (
    <HrmsContext.Provider value={{ state, dispatch, logAudit }}>
      {children}
    </HrmsContext.Provider>
  );
}

export function useHrms() {
  const ctx = useContext(HrmsContext);
  if (!ctx) {
    throw new Error('useHrms must be used inside HrmsProvider');
  }
  return ctx;
}
