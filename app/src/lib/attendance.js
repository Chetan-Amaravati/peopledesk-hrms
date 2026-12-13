/**
 * Pure attendance calculations for PeopleDesk HRMS.
 * Rules come from docs/expected-results.md and settings.
 */

export const ATTENDANCE_CODES = ['P', 'LP', 'A', 'WO', 'CL', 'SL', 'EL', 'NJ'];

export const ATTENDANCE_LABELS = {
  P: 'Present',
  LP: 'Late Present',
  A: 'Absent',
  WO: 'Weekly Off',
  CL: 'Casual Leave',
  SL: 'Sick Leave',
  EL: 'Earned Leave',
  NJ: 'Not Joined',
};

/**
 * Computes monthly attendance metrics and policy flags for one employee.
 */
export function summarizeAttendance(codes = [], settings = {}) {
  const absenteeismFlagAt = Number(settings.absenteeismFlagAt ?? 2);
  const lateFlagAt = Number(settings.lateFlagAt ?? 3);
  const attendanceTarget = Number(settings.attendanceTarget ?? 0.9);

  let p = 0;
  let lp = 0;
  let a = 0;
  let wo = 0;
  let cl = 0;
  let sl = 0;
  let el = 0;
  let nj = 0;

  for (const code of codes) {
    if (code === 'P') p += 1;
    else if (code === 'LP') lp += 1;
    else if (code === 'A') a += 1;
    else if (code === 'WO') wo += 1;
    else if (code === 'CL') cl += 1;
    else if (code === 'SL') sl += 1;
    else if (code === 'EL') el += 1;
    else if (code === 'NJ') nj += 1;
  }

  const totalDays = codes.length;
  // Working days exclude weekly offs (Sundays) and days before the employee joined
  const workingDays = totalDays - wo - nj;
  // Late arrivals still count as present for the day
  const present = p + lp;
  const leave = cl + sl + el;
  const absent = a;
  const unpaidDays = absent + nj;

  const attendanceRatio = workingDays > 0 ? (present + leave) / workingDays : 0;
  const presentRatio = workingDays > 0 ? present / workingDays : 0;

  const attendancePct = Number((attendanceRatio * 100).toFixed(1));
  const presentPct = Number((presentRatio * 100).toFixed(1));

  const flags = [];
  if (absent >= absenteeismFlagAt) {
    flags.push('High absenteeism');
  }
  if (lp >= lateFlagAt) {
    flags.push('Frequent late marks');
  }

  return {
    totalDays,
    wo,
    nj,
    workingDays,
    p,
    present,
    late: lp,
    leave,
    cl,
    sl,
    el,
    absent,
    unpaidDays,
    attendancePct,
    presentPct,
    belowTarget: workingDays > 0 && attendanceRatio < attendanceTarget,
    flags,
  };
}

/**
 * Computes attendance summaries across all employees and company-wide totals.
 */
export function summarizeAllAttendance(employees = [], attendanceMap = {}, settings = {}) {
  const byEmployee = {};
  let totalAttendancePct = 0;
  let totalLateMarks = 0;
  let totalAbsentDays = 0;
  let totalLeaveDays = 0;

  for (const emp of employees) {
    const summary = summarizeAttendance(attendanceMap[emp.id] || [], settings);
    byEmployee[emp.id] = summary;
    totalAttendancePct += summary.attendancePct;
    totalLateMarks += summary.late;
    totalAbsentDays += summary.absent;
    totalLeaveDays += summary.leave;
  }

  const companyAvgAttendancePct =
    employees.length > 0
      ? Number((totalAttendancePct / employees.length).toFixed(1))
      : 0;

  return {
    byEmployee,
    companyAvgAttendancePct,
    totalLateMarks,
    totalAbsentDays,
    totalLeaveDays,
  };
}

/**
 * Returns day-of-week metadata for every day in a YYYY-MM month (e.g. '2026-11').
 */
export function getMonthDays(monthStr = '2026-11') {
  const [yearStr, monStr] = monthStr.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monStr) - 1;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const days = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = new Date(year, monthIndex, day);
    const dayOfWeek = date.getDay();
    const iso = `${yearStr}-${monStr}-${String(day).padStart(2, '0')}`;
    days.push({
      day,
      iso,
      weekday: weekdays[dayOfWeek],
      isSunday: dayOfWeek === 0,
    });
  }
  return days;
}

/**
 * Extracts Absent (A) and Late Present (LP) entries across employees for discrepancy review.
 */
export function extractDiscrepancies(
  employees = [],
  attendanceMap = {},
  monthStr = '2026-11'
) {
  const days = getMonthDays(monthStr);
  const discrepancies = [];

  for (const emp of employees) {
    const row = attendanceMap[emp.id] || [];
    row.forEach((code, idx) => {
      if (code === 'A' || code === 'LP') {
        const dayMeta = days[idx];
        discrepancies.push({
          key: `${emp.id}-${idx + 1}`,
          empId: emp.id,
          name: emp.name,
          department: emp.department,
          day: idx + 1,
          isoDate: dayMeta ? dayMeta.iso : `${monthStr}-${String(idx + 1).padStart(2, '0')}`,
          weekday: dayMeta ? dayMeta.weekday : '',
          code,
        });
      }
    });
  }

  return discrepancies;
}

