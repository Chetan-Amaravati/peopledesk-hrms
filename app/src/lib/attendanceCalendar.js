/**
 * Pure M3 helpers for:
 *  - FullCalendar event mapping (Attendance Calendar & Leave Calendar across Self/Team/Company)
 *  - Live "Who Is In" board aggregation with break & shift status
 *  - Break-time calculation
 */
import { addDays, format, isValid, parseISO } from 'date-fns';
import { ATTENDANCE_LABELS, getMonthDays } from './attendance.js';

export const LEAVE_CALENDAR_COLORS = {
  CL: { bg: '#0F8B8D', border: '#0D7577', text: '#FFFFFF', label: 'Casual Leave' },
  SL: { bg: '#D97706', border: '#B45309', text: '#FFFFFF', label: 'Sick Leave' },
  EL: { bg: '#1F3A5F', border: '#172C48', text: '#FFFFFF', label: 'Earned Leave' },
  LOP: { bg: '#DC2626', border: '#B91C1C', text: '#FFFFFF', label: 'Loss of Pay' },
  COMP: { bg: '#7C3AED', border: '#6D28D9', text: '#FFFFFF', label: 'Comp-Off' },
  HOLIDAY: { bg: '#4F46E5', border: '#4338CA', text: '#FFFFFF', label: 'Company Holiday' },
};

export const ATTENDANCE_EVENT_COLORS = {
  P: { bg: '#ECFDF5', border: '#10B981', text: '#047857' },
  LP: { bg: '#FFFBEB', border: '#F59E0B', text: '#B45309' },
  A: { bg: '#FEF2F2', border: '#EF4444', text: '#B91C1C' },
  CL: { bg: '#F0FDFA', border: '#0F8B8D', text: '#0F766E' },
  SL: { bg: '#EFF6FF', border: '#3B82F6', text: '#1D4ED8' },
  EL: { bg: '#EEF2FF', border: '#6366F1', text: '#4338CA' },
  WO: { bg: '#F1F5F9', border: '#CBD5E1', text: '#64748B' },
  NJ: { bg: '#F8FAFC', border: '#E2E8F0', text: '#94A3B8' },
  HOLIDAY: { bg: '#EDE9FE', border: '#7C3AED', text: '#5B21B6' },
};

/**
 * Formats a YYYY-MM month string into a readable label (e.g. "December 2026").
 */
export function formatMonthTitle(monthStr = '2026-11') {
  const parsed = parseISO(`${monthStr}-01`);
  if (!isValid(parsed)) return monthStr;
  return format(parsed, 'MMMM yyyy');
}

/**
 * Computes total break duration in minutes from [{ startAt, endAt }] entries.
 */
export function calculateTotalBreakMinutes(breaks = [], referenceTimeStr = null) {
  let mins = 0;
  for (const b of breaks) {
    if (!b?.startAt) continue;
    const start = new Date(b.startAt);
    const end = b.endAt ? new Date(b.endAt) : referenceTimeStr ? new Date(referenceTimeStr) : null;
    if (!end || Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) continue;
    const diff = Math.round((end.getTime() - start.getTime()) / 60000);
    if (diff > 0) mins += diff;
  }
  return mins;
}

/**
 * Builds FullCalendar-compatible event objects for a single employee's monthly attendance register
 * plus company holidays and live punch timings.
 */
export function buildAttendanceCalendarEvents({
  employee,
  monthStr = '2026-11',
  monthAttendanceRow = [],
  punchesByDate = {},
  holidays = [],
}) {
  if (!employee) return [];
  const days = getMonthDays(monthStr);
  const holidayByDate = new Map(holidays.map((h) => [h.date, h]));
  const events = [];

  days.forEach((d, idx) => {
    const holiday = holidayByDate.get(d.iso);
    if (holiday) {
      events.push({
        id: `hol-${holiday.id}-${d.iso}`,
        title: `Holiday: ${holiday.name}`,
        start: d.iso,
        allDay: true,
        backgroundColor: ATTENDANCE_EVENT_COLORS.HOLIDAY.bg,
        borderColor: ATTENDANCE_EVENT_COLORS.HOLIDAY.border,
        textColor: ATTENDANCE_EVENT_COLORS.HOLIDAY.text,
        extendedProps: { kind: 'holiday', holiday, isoDate: d.iso, day: d.day },
      });
      return;
    }

    const code = monthAttendanceRow?.[idx] ?? (d.isSunday ? 'WO' : '');
    if (!code) return;

    const palette = ATTENDANCE_EVENT_COLORS[code] || ATTENDANCE_EVENT_COLORS.P;
    const punch = punchesByDate?.[d.iso]?.[employee.id];
    const inStr = punch?.checkInAt ? punch.checkInAt.slice(11, 16) : null;
    const outStr = punch?.checkOutAt ? punch.checkOutAt.slice(11, 16) : null;
    let subtitle = ATTENDANCE_LABELS[code] || code;
    if (inStr && outStr) subtitle = `${code} · ${inStr}–${outStr} (${punch.workedHours}h)`;
    else if (inStr) subtitle = `${code} · In ${inStr}`;

    events.push({
      id: `att-${employee.id}-${d.iso}`,
      title: subtitle,
      start: d.iso,
      allDay: true,
      backgroundColor: palette.bg,
      borderColor: palette.border,
      textColor: palette.text,
      extendedProps: {
        kind: 'attendance',
        empId: employee.id,
        name: employee.name,
        department: employee.department,
        isoDate: d.iso,
        day: d.day,
        weekday: d.weekday,
        code,
        punch,
      },
    });
  });

  return events;
}

/**
 * Builds FullCalendar events for Leave & Holiday calendar across 'self', 'team', or 'company' scopes.
 */
export function buildLeaveCalendarEvents({
  leaves = [],
  holidays = [],
  employees = [],
  scope = 'team',
  viewerEmpId = null,
  managerSubtreeIds = [],
  viewerRole = 'hr_admin',
}) {
  const empMap = new Map(employees.map((e) => [e.id, e]));
  const viewerEmp = viewerEmpId ? empMap.get(viewerEmpId) : null;

  let allowedEmpSet = null;
  if (scope === 'self' && viewerEmpId) {
    allowedEmpSet = new Set([viewerEmpId]);
  } else if (scope === 'team' && viewerEmpId) {
    if (managerSubtreeIds?.length > 0) {
      allowedEmpSet = new Set([viewerEmpId, ...managerSubtreeIds]);
    } else if (viewerEmp) {
      allowedEmpSet = new Set(
        employees.filter((e) => e.department === viewerEmp.department).map((e) => e.id)
      );
    }
  } else if (viewerRole === 'employee' && scope === 'company' && viewerEmp) {
    // Allow employee to see anonymized/basic company-wide approved absence + holidays safely
    allowedEmpSet = null;
  }

  const events = [];

  for (const h of holidays) {
    events.push({
      id: `hol-${h.id}`,
      title: `★ ${h.name}`,
      start: h.date,
      allDay: true,
      backgroundColor: LEAVE_CALENDAR_COLORS.HOLIDAY.bg,
      borderColor: LEAVE_CALENDAR_COLORS.HOLIDAY.border,
      textColor: LEAVE_CALENDAR_COLORS.HOLIDAY.text,
      extendedProps: { kind: 'holiday', holiday: h },
    });
  }

  for (const lv of leaves) {
    if (lv.status === 'Rejected' || lv.status === 'Cancelled') continue;
    if (allowedEmpSet && !allowedEmpSet.has(lv.empId)) continue;

    const emp = empMap.get(lv.empId);
    const palette = LEAVE_CALENDAR_COLORS[lv.type] || LEAVE_CALENDAR_COLORS.CL;
    const isPending = lv.status.startsWith('Pending');

    // FullCalendar `end` for all-day spans is exclusive, so add 1 day to inclusive `to`
    const parsedEnd = parseISO(lv.to);
    const exclusiveEnd = isValid(parsedEnd)
      ? format(addDays(parsedEnd, 1), 'yyyy-MM-dd')
      : lv.to;

    const halfTag = lv.isHalfDay ? ' (0.5d)' : '';
    const statusTag = isPending ? ' · Pending' : '';
    const title = `${emp?.name || lv.empId} — ${lv.type}${halfTag}${statusTag}`;

    events.push({
      id: `leave-${lv.id}`,
      title,
      start: lv.from,
      end: exclusiveEnd,
      allDay: true,
      backgroundColor: palette.bg,
      borderColor: palette.border,
      textColor: palette.text,
      classNames: isPending ? ['fc-event-pending'] : [],
      extendedProps: {
        kind: 'leave',
        leave: lv,
        employee: emp || null,
      },
    });
  }

  return events;
}

/**
 * Computes live "Who Is In" board entries from today's punches, shifts, and attendance codes.
 */
export function buildLiveWhoIsInBoard({
  employees = [],
  punchesToday = {},
  monthAttendanceMap = {},
  dayIndex = 13,
  shifts = [],
}) {
  const shiftMap = new Map((shifts || []).map((s) => [s.id, s]));
  const defaultShift = shifts?.[0] || { id: 'SH-GEN', name: 'General Shift', start: '09:30', end: '18:30', graceMins: 15 };

  const activePool = employees.filter((e) => e.status !== 'Exited');
  const entries = [];
  const summary = {
    total: activePool.length,
    inOffice: 0,
    late: 0,
    onBreak: 0,
    checkedOut: 0,
    onLeave: 0,
    absentOrPending: 0,
  };

  for (const emp of activePool) {
    const punch = punchesToday?.[emp.id] || null;
    const code = monthAttendanceMap?.[emp.id]?.[dayIndex] || '';
    const shift = shiftMap.get(emp.shiftId) || defaultShift;
    const activeBreak = (punch?.breaks || []).find((b) => b.startAt && !b.endAt) || null;
    const totalBreakMins = calculateTotalBreakMinutes(punch?.breaks || []);

    let boardStatus = 'Pending';
    if (punch?.checkInAt && punch?.checkOutAt) {
      boardStatus = 'Checked Out';
      summary.checkedOut += 1;
    } else if (punch?.checkInAt && activeBreak) {
      boardStatus = 'On Break';
      summary.onBreak += 1;
      summary.inOffice += 1;
    } else if (punch?.checkInAt && (punch.isLate || code === 'LP')) {
      boardStatus = 'Late';
      summary.late += 1;
      summary.inOffice += 1;
    } else if (punch?.checkInAt) {
      boardStatus = 'Checked In';
      summary.inOffice += 1;
    } else if (code === 'CL' || code === 'SL' || code === 'EL' || code === 'COMP') {
      boardStatus = 'On Leave';
      summary.onLeave += 1;
    } else if (code === 'LP') {
      boardStatus = 'Late';
      summary.late += 1;
      summary.inOffice += 1;
    } else if (code === 'P') {
      boardStatus = 'Checked In';
      summary.inOffice += 1;
    } else if (code === 'A' || code === 'LOP') {
      boardStatus = 'Absent';
      summary.absentOrPending += 1;
    } else {
      boardStatus = 'Pending';
      summary.absentOrPending += 1;
    }

    entries.push({
      empId: emp.id,
      name: emp.name,
      designation: emp.designation,
      department: emp.department,
      location: punch?.locationNote || emp.location,
      shift,
      checkInTime: punch?.checkInAt ? punch.checkInAt.slice(11, 16) : null,
      checkOutTime: punch?.checkOutAt ? punch.checkOutAt.slice(11, 16) : null,
      workedHours: punch?.workedHours ?? 0,
      isLate: Boolean(punch?.isLate || code === 'LP'),
      onBreak: Boolean(activeBreak),
      breakStartTime: activeBreak?.startAt ? activeBreak.startAt.slice(11, 16) : null,
      totalBreakMins,
      code,
      boardStatus,
    });
  }

  const priority = {
    'On Break': 0,
    Late: 1,
    'Checked In': 2,
    'Checked Out': 3,
    Pending: 4,
    'On Leave': 5,
    Absent: 6,
  };

  entries.sort(
    (a, b) =>
      (priority[a.boardStatus] ?? 9) - (priority[b.boardStatus] ?? 9) ||
      a.name.localeCompare(b.name)
  );

  return { entries, summary };
}
