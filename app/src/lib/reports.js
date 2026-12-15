/**
 * Pure report & summary calculations (headcount movement, attrition, onboarding progress,
 * dashboard aggregations, 5 management reports, and ExcelJS export).
 */
import { summarizeAllAttendance } from './attendance.js';
import { summarizeLeavesByEmployee, summarizeLeavesByType } from './leave.js';
import { calculatePayrollSummary } from './payroll.js';
import { formatDate } from './formatters.js';

/**
 * Computes opening, joiners, exits, closing headcount, and monthly attrition %
 * for the given YYYY-MM month.
 */
export function calculateHeadcountSummary(employees = [], monthStr = '2026-11') {
  const monthStart = `${monthStr}-01`;

  const joiners = employees.filter(
    (emp) => emp.joiningDate && emp.joiningDate.startsWith(monthStr)
  );

  const exits = employees.filter(
    (emp) => emp.lastWorkingDay && emp.lastWorkingDay.startsWith(monthStr)
  );

  // Opening headcount = employees who joined before this month and did not exit before this month
  const openingList = employees.filter((emp) => {
    const joinedBeforeMonth = emp.joiningDate && emp.joiningDate < monthStart;
    const exitedBeforeMonth = emp.lastWorkingDay && emp.lastWorkingDay < monthStart;
    return joinedBeforeMonth && !exitedBeforeMonth;
  });

  const opening = openingList.length;
  const joinerCount = joiners.length;
  const exitCount = exits.length;
  const closing = opening + joinerCount - exitCount;
  const avgHeadcount = (opening + closing) / 2;
  const attritionPct =
    avgHeadcount > 0 ? Number(((exitCount / avgHeadcount) * 100).toFixed(1)) : 0;

  return {
    opening,
    joiners,
    joinerCount,
    exits,
    exitCount,
    closing,
    attritionPct,
  };
}

/**
 * Computes document onboarding and induction completion metrics.
 */
export function summarizeOnboarding(onboarding = { documents: [], induction: [] }) {
  const docs = onboarding?.documents || [];
  const induction = onboarding?.induction || [];

  const applicableDocs = docs.filter((d) => d.status !== 'Not applicable');
  const verifiedDocs = applicableDocs.filter((d) => d.status === 'Verified');
  const pendingDocs = applicableDocs.filter((d) => d.status !== 'Verified');

  const docTotal = applicableDocs.length;
  const docVerified = verifiedDocs.length;
  const docPct = docTotal > 0 ? Number(((docVerified / docTotal) * 100).toFixed(1)) : 0;

  const indTotal = induction.length;
  const indDone = induction.filter((i) => i.status === 'Done').length;
  const indPct = indTotal > 0 ? Number(((indDone / indTotal) * 100).toFixed(1)) : 0;

  return {
    docTotal,
    docVerified,
    docPendingCount: pendingDocs.length,
    docPct,
    indTotal,
    indDone,
    indPct,
  };
}

/**
 * Groups employees by department with counts.
 */
export function groupHeadcountByDepartment(employees = []) {
  const counts = {};
  for (const emp of employees) {
    const dept = emp.department || 'Unassigned';
    counts[dept] = (counts[dept] || 0) + 1;
  }
  return Object.entries(counts).map(([department, count]) => ({
    department,
    count,
  }));
}

/**
 * Creates a fresh default onboarding & induction checklist for a new employee
 * using the template structure from seed.json.
 */
export function createDefaultOnboardingChecklist(employeeId, templateOnboarding) {
  const docs = (templateOnboarding?.documents || []).map((doc) => ({
    item: doc.item,
    category: doc.category,
    owner: doc.owner,
    due: doc.due,
    status:
      doc.item === 'Employee code created in HRMS' ? 'Verified' : 'Pending',
    date:
      doc.item === 'Employee code created in HRMS'
        ? new Date().toISOString().slice(0, 10)
        : null,
    remarks: doc.item === 'Employee code created in HRMS' ? employeeId : '',
  }));

  const induction = (templateOnboarding?.induction || []).map((act) => ({
    activity: act.activity,
    when: act.when,
    owner: act.owner,
    status: 'Pending',
    date: null,
    notes: '',
  }));

  return {
    employeeId,
    documents: docs,
    induction,
  };
}

/**
 * Aggregates KPI metrics, chart datasets, and "Needs attention" items for Dashboard.
 */
export function buildDashboardData(state) {
  const employees = state.employees || [];
  const attendanceReport = summarizeAllAttendance(
    employees,
    state.attendance,
    state.settings
  );
  const leaveTotals = summarizeLeavesByType(state.leaves);
  const payroll = calculatePayrollSummary(
    employees,
    state.salaryStructures,
    attendanceReport.byEmployee,
    state.settings
  );
  const onboardingSummary = summarizeOnboarding(state.onboarding);
  const headcountSummary = calculateHeadcountSummary(employees, state.month);
  const departmentHeadcount = groupHeadcountByDepartment(employees);

  let totalPresentDays = 0;
  let totalWorkingDays = 0;
  const attendanceByEmployee = employees.map((emp) => {
    const summary = attendanceReport.byEmployee[emp.id];
    totalPresentDays += summary.present;
    totalWorkingDays += summary.workingDays;
    return {
      empId: emp.id,
      shortName: emp.name.split(' ')[0],
      fullName: emp.name,
      attendancePct: summary.attendancePct,
      belowTarget: summary.belowTarget,
    };
  });

  const payrollCostSplit = [
    { name: 'Net Pay', value: payroll.totals.netPay, color: '#0F8B8D' },
    { name: 'PF (Emp + Er)', value: payroll.pfPayableTotal, color: '#1F3A5F' },
    { name: 'ESI (Emp + Er)', value: payroll.esiPayableTotal, color: '#F59E0B' },
    { name: 'Prof. Tax', value: payroll.ptPayableTotal, color: '#64748B' },
    { name: 'Other Ded.', value: payroll.totals.otherDeduction, color: '#94A3B8' },
  ].filter((item) => item.value > 0);

  const needsAttention = [];

  for (const emp of employees) {
    const att = attendanceReport.byEmployee[emp.id];
    if (att.absent >= Number(state.settings?.absenteeismFlagAt ?? 2)) {
      needsAttention.push({
        id: `abs-${emp.id}`,
        category: 'Absenteeism',
        severity: att.belowTarget ? 'red' : 'amber',
        title: `${emp.name} (${emp.id}) — ${att.absent} absent days`,
        detail: `Attendance ${att.attendancePct.toFixed(1)}% (${att.present} present / ${att.workingDays} working)`,
        route: '/attendance',
      });
    }
    if (att.late >= Number(state.settings?.lateFlagAt ?? 3)) {
      needsAttention.push({
        id: `late-${emp.id}`,
        category: 'Late Pattern',
        severity: 'amber',
        title: `${emp.name} (${emp.id}) — ${att.late} late marks`,
        detail: `Threshold is >= ${state.settings?.lateFlagAt ?? 3} late arrivals`,
        route: '/attendance',
      });
    }
    if (emp.status === 'Notice Period') {
      needsAttention.push({
        id: `notice-${emp.id}`,
        category: 'Notice Period',
        severity: 'amber',
        title: `${emp.name} (${emp.id}) on Notice Period`,
        detail: `Last working day: ${formatDate(emp.lastWorkingDay)} · Initiate F&F exit clearance`,
        route: '/employees',
      });
    }
  }

  if (onboardingSummary.docPendingCount > 0) {
    const obEmp = employees.find((e) => e.id === state.onboarding?.employeeId);
    needsAttention.push({
      id: `onboard-${state.onboarding?.employeeId}`,
      category: 'Pending Docs',
      severity: 'teal',
      title: `${obEmp?.name || state.onboarding?.employeeId} (${state.onboarding?.employeeId}) — ${onboardingSummary.docPendingCount} pending onboarding items`,
      detail: `${onboardingSummary.docVerified} of ${onboardingSummary.docTotal} applicable documents verified (${onboardingSummary.docPct.toFixed(1)}%)`,
      route: '/onboarding',
    });
  }

  return {
    kpis: {
      headcount: employees.length,
      closingHeadcount: headcountSummary.closing,
      totalPresentDays,
      totalWorkingDays,
      avgAttendancePct: attendanceReport.companyAvgAttendancePct,
      leaveDaysTaken: leaveTotals.total,
      netPayroll: payroll.totals.netPay,
      employerCost: payroll.totals.employerCost,
      payrollStatus: state.payrollStatus,
      pendingOnboardingItems: onboardingSummary.docPendingCount,
      onboardingPct: onboardingSummary.docPct,
    },
    departmentHeadcount,
    attendanceByEmployee,
    payrollCostSplit,
    needsAttention,
  };
}

/**
 * Builds structured datasets for the 5 management reports (R1 to R5).
 */
export function buildFiveReports(state) {
  const employees = state.employees || [];
  const attendanceReport = summarizeAllAttendance(
    employees,
    state.attendance,
    state.settings
  );
  const leaveRows = summarizeLeavesByEmployee(
    employees,
    state.leaves,
    state.leaveUsedTillOct,
    state.settings
  );
  const payroll = calculatePayrollSummary(
    employees,
    state.salaryStructures,
    attendanceReport.byEmployee,
    state.settings
  );
  const headcount = calculateHeadcountSummary(employees, state.month);

  const employeeMaster = employees.map((emp) => ({
    empId: emp.id,
    name: emp.name,
    designation: emp.designation,
    department: emp.department,
    joiningDate: formatDate(emp.joiningDate),
    employmentType: emp.employmentType,
    location: emp.location,
    manager: emp.manager,
    status: emp.status,
    lastWorkingDay: emp.lastWorkingDay ? formatDate(emp.lastWorkingDay) : '-',
  }));

  const monthlyAttendance = employees.map((emp) => {
    const att = attendanceReport.byEmployee[emp.id];
    return {
      empId: emp.id,
      name: emp.name,
      department: emp.department,
      workingDays: att.workingDays,
      present: att.present,
      late: att.late,
      leave: att.leave,
      absent: att.absent,
      unpaidDays: att.unpaidDays,
      attendancePct: att.attendancePct,
      presentPct: att.presentPct,
      flags: att.flags.length ? att.flags.join(', ') : 'None',
    };
  });

  const leaveSummary = leaveRows.map((row) => ({
    empId: row.empId,
    name: row.name,
    department: row.department,
    clUsedNov: row.novUsed.CL,
    slUsedNov: row.novUsed.SL,
    elUsedNov: row.novUsed.EL,
    clBalance: row.balance.CL,
    slBalance: row.balance.SL,
    elBalance: row.balance.EL,
  }));

  const payrollSummary = payroll;

  const joinersRows = headcount.joiners.map((emp) => ({
    empId: emp.id,
    name: emp.name,
    department: emp.department,
    designation: emp.designation,
    date: formatDate(emp.joiningDate),
    remarks: 'New Joiner',
  }));

  const exitsRows = headcount.exits.map((emp) => ({
    empId: emp.id,
    name: emp.name,
    department: emp.department,
    designation: emp.designation,
    date: formatDate(emp.lastWorkingDay),
    remarks: state.exitReasons?.[emp.id] || emp.status,
  }));

  return {
    employeeMaster,
    monthlyAttendance,
    attendanceAvgPct: attendanceReport.companyAvgAttendancePct,
    totalLateMarks: attendanceReport.totalLateMarks,
    totalAbsentDays: attendanceReport.totalAbsentDays,
    leaveSummary,
    payrollSummary,
    headcount,
    joinersRows,
    exitsRows,
  };
}

/**
 * Generates an ExcelJS Workbook buffer with styled navy headers and tabular data.
 */
export async function buildReportWorkbook({
  sheetName = 'Report',
  title,
  columns = [],
  rows = [],
  footerRow = null,
}) {
  const { default: ExcelJS } = await import('exceljs');
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'PeopleDesk HRMS';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(sheetName.slice(0, 31));

  if (title) {
    const titleRow = sheet.addRow([title]);
    titleRow.font = { bold: true, size: 13, color: { argb: 'FF1F3A5F' } };
    sheet.addRow([]);
  }

  const headerRow = sheet.addRow(columns.map((c) => c.label));
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1F3A5F' },
    };
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'left' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
  headerRow.height = 24;

  for (const row of rows) {
    const values = columns.map((c) =>
      typeof c.excelValue === 'function' ? c.excelValue(row) : row[c.key]
    );
    const excelRow = sheet.addRow(values);
    excelRow.eachCell((cell, colIdx) => {
      const colDef = columns[colIdx - 1];
      cell.font = { size: 10, color: { argb: 'FF0F172A' } };
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      };
      if (colDef?.align === 'right') {
        cell.alignment = { horizontal: 'right' };
      }
    });
  }

  if (footerRow) {
    const fRow = sheet.addRow(columns.map((c) => footerRow[c.key] ?? ''));
    fRow.eachCell((cell, colIdx) => {
      const colDef = columns[colIdx - 1];
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' },
      };
      cell.font = { bold: true, size: 10, color: { argb: 'FF1F3A5F' } };
      cell.border = {
        top: { style: 'medium', color: { argb: 'FF94A3B8' } },
        bottom: { style: 'double', color: { argb: 'FF94A3B8' } },
      };
      if (colDef?.align === 'right') {
        cell.alignment = { horizontal: 'right' };
      }
    });
  }

  columns.forEach((col, i) => {
    const columnObj = sheet.getColumn(i + 1);
    const maxLen = Math.max(
      col.label.length,
      ...rows.map((r) => String(r[col.key] ?? '').length)
    );
    columnObj.width = Math.min(Math.max(maxLen + 4, 12), 36);
  });

  return workbook.xlsx.writeBuffer();
}


