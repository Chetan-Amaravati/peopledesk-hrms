import { eachDayOfInterval, parseISO, isValid } from 'date-fns';

export const LEAVE_TYPES = ['CL', 'SL', 'EL'];

export const LEAVE_TYPE_NAMES = {
  CL: 'Casual Leave',
  SL: 'Sick Leave',
  EL: 'Earned Leave',
};

/**
 * Counts leave days between two ISO dates (inclusive), excluding Sundays.
 */
export function countLeaveDays(fromDateStr, toDateStr) {
  if (!fromDateStr || !toDateStr) return 0;
  const start = parseISO(fromDateStr);
  const end = parseISO(toDateStr);
  if (!isValid(start) || !isValid(end) || start > end) return 0;

  const days = eachDayOfInterval({ start, end });
  // Sundays are weekly off and do not consume leave balance
  return days.filter((d) => d.getDay() !== 0).length;
}

/**
 * Calculates approved leave used in the current dataset and remaining balances.
 */
export function calculateLeaveBalances(
  empId,
  leaves = [],
  leaveUsedTillOct = {},
  settings = {}
) {
  const entitlement = {
    CL: Number(settings.leaveEntitlement?.CL ?? 12),
    SL: Number(settings.leaveEntitlement?.SL ?? 12),
    EL: Number(settings.leaveEntitlement?.EL ?? 15),
  };

  const priorUsed = {
    CL: Number(leaveUsedTillOct[empId]?.CL ?? 0),
    SL: Number(leaveUsedTillOct[empId]?.SL ?? 0),
    EL: Number(leaveUsedTillOct[empId]?.EL ?? 0),
  };

  const novUsed = { CL: 0, SL: 0, EL: 0 };

  for (const req of leaves) {
    if (req.empId === empId && req.status === 'Approved' && LEAVE_TYPES.includes(req.type)) {
      novUsed[req.type] += countLeaveDays(req.from, req.to);
    }
  }

  const balance = {
    CL: entitlement.CL - priorUsed.CL - novUsed.CL,
    SL: entitlement.SL - priorUsed.SL - novUsed.SL,
    EL: entitlement.EL - priorUsed.EL - novUsed.EL,
  };

  return {
    empId,
    entitlement,
    priorUsed,
    novUsed,
    balance,
    totalUsedNov: novUsed.CL + novUsed.SL + novUsed.EL,
  };
}

/**
 * Validates a new leave request and blocks requests exceeding remaining balance.
 */
export function validateLeaveRequest(
  request,
  leaves = [],
  leaveUsedTillOct = {},
  settings = {}
) {
  const errors = {};
  if (!request.empId) errors.empId = 'Select an employee';
  if (!LEAVE_TYPES.includes(request.type)) errors.type = 'Select a leave type';
  if (!request.from) errors.from = 'Start date is required';
  if (!request.to) errors.to = 'End date is required';
  if (!request.reason?.trim()) errors.reason = 'Reason is required';

  const days = countLeaveDays(request.from, request.to);
  if (request.from && request.to && request.from > request.to) {
    errors.to = 'End date cannot be before start date';
  } else if (request.from && request.to && days === 0) {
    errors.to = 'Selected range contains only Sundays (weekly off)';
  }

  let available = 0;
  if (request.empId && LEAVE_TYPES.includes(request.type)) {
    const summary = calculateLeaveBalances(
      request.empId,
      leaves,
      leaveUsedTillOct,
      settings
    );
    available = summary.balance[request.type];
    if (days > available) {
      errors.balance = `Insufficient ${request.type} balance: requested ${days} day(s), available ${available} day(s)`;
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    days,
    available,
    errors,
  };
}

/**
 * Summarizes leave days taken in the month by leave type across all approved requests.
 */
export function summarizeLeavesByType(leaves = []) {
  const totals = { CL: 0, SL: 0, EL: 0, total: 0 };
  for (const req of leaves) {
    if (req.status === 'Approved' && LEAVE_TYPES.includes(req.type)) {
      const days = countLeaveDays(req.from, req.to);
      totals[req.type] += days;
      totals.total += days;
    }
  }
  return totals;
}

/**
 * Generates the next leave request ID like L009.
 */
export function generateNextLeaveId(leaves = []) {
  let maxNum = 0;
  for (const req of leaves) {
    const match = /^L(\d+)$/i.exec(req.id || '');
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `L${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Builds leave balance and November usage summaries for all employees.
 */
export function summarizeLeavesByEmployee(
  employees = [],
  leaves = [],
  leaveUsedTillOct = {},
  settings = {}
) {
  return employees.map((emp) => ({
    empId: emp.id,
    name: emp.name,
    department: emp.department,
    ...calculateLeaveBalances(emp.id, leaves, leaveUsedTillOct, settings),
  }));
}

/**
 * Returns 0-based day indices within YYYY-MM for non-Sunday dates between from and to.
 */
export function getLeaveDayIndicesInMonth(fromDateStr, toDateStr, monthStr = '2026-11') {
  if (!fromDateStr || !toDateStr) return [];
  const start = parseISO(fromDateStr);
  const end = parseISO(toDateStr);
  if (!isValid(start) || !isValid(end) || start > end) return [];

  const days = eachDayOfInterval({ start, end });
  const indices = [];
  for (const d of days) {
    if (d.getDay() === 0) continue;
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    if (`${yyyy}-${mm}` === monthStr) {
      indices.push(d.getDate() - 1);
    }
  }
  return indices;
}

