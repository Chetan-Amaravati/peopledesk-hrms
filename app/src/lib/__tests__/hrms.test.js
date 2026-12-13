import { describe, it, expect } from 'vitest';
import seed from '../../data/seed.json';
import {
  summarizeAttendance,
  summarizeAllAttendance,
  extractDiscrepancies,
} from '../attendance.js';
import {
  countLeaveDays,
  calculateLeaveBalances,
  validateLeaveRequest,
  summarizeLeavesByType,
  getLeaveDayIndicesInMonth,
  generateNextLeaveId,
} from '../leave.js';
import { calculatePayrollSummary } from '../payroll.js';
import {
  calculateHeadcountSummary,
  summarizeOnboarding,
  createDefaultOnboardingChecklist,
  buildDashboardData,
  buildFiveReports,
  buildReportWorkbook,
} from '../reports.js';
import {
  formatCurrency,
  formatDate,
  maskEmail,
  maskMobile,
  numberToIndianWords,
} from '../formatters.js';

describe('Attendance calculations (November 2026)', () => {
  const { byEmployee, companyAvgAttendancePct, totalLateMarks, totalAbsentDays } =
    summarizeAllAttendance(seed.employees, seed.attendance, seed.settings);

  const expectedAttendance = [
    ['EMP001', 25, 21, 0, 4, 0, 0, 100.0, 84.0],
    ['EMP002', 25, 25, 3, 0, 0, 0, 100.0, 100.0],
    ['EMP003', 25, 23, 1, 2, 0, 0, 100.0, 92.0],
    ['EMP004', 19, 19, 1, 0, 0, 8, 100.0, 100.0],
    ['EMP005', 25, 25, 2, 0, 0, 0, 100.0, 100.0],
    ['EMP006', 25, 22, 0, 3, 0, 0, 100.0, 88.0],
    ['EMP007', 25, 20, 1, 5, 0, 0, 100.0, 80.0],
    ['EMP008', 25, 21, 4, 2, 2, 2, 92.0, 84.0],
    ['EMP009', 25, 22, 2, 0, 3, 3, 88.0, 88.0],
    ['EMP010', 25, 25, 1, 0, 0, 0, 100.0, 100.0],
  ];

  it.each(expectedAttendance)(
    'matches expected attendance metrics for %s',
    (empId, workingDays, present, late, leave, absent, unpaidDays, attPct, presPct) => {
      const res = byEmployee[empId];
      expect(res.workingDays).toBe(workingDays);
      expect(res.present).toBe(present);
      expect(res.late).toBe(late);
      expect(res.leave).toBe(leave);
      expect(res.absent).toBe(absent);
      expect(res.unpaidDays).toBe(unpaidDays);
      expect(res.attendancePct).toBe(attPct);
      expect(res.presentPct).toBe(presPct);
    }
  );

  it('matches company-wide attendance averages and totals', () => {
    expect(companyAvgAttendancePct).toBe(98.0);
    expect(totalLateMarks).toBe(15);
    expect(totalAbsentDays).toBe(5);
  });

  it('triggers absenteeism, late marks, and below-target flags properly', () => {
    expect(byEmployee.EMP002.flags).toContain('Frequent late marks');
    expect(byEmployee.EMP008.flags).toContain('High absenteeism');
    expect(byEmployee.EMP008.flags).toContain('Frequent late marks');
    expect(byEmployee.EMP009.flags).toContain('High absenteeism');
    expect(byEmployee.EMP009.belowTarget).toBe(true);
    expect(byEmployee.EMP008.belowTarget).toBe(false);
  });
});

describe('Leave calculations', () => {
  const expectedBalances = [
    ['EMP001', 1, 0, 3, 7, 10, 9],
    ['EMP003', 0, 2, 0, 7, 9, 15],
    ['EMP006', 3, 0, 0, 3, 9, 11],
    ['EMP007', 0, 0, 5, 10, 12, 4],
    ['EMP008', 1, 1, 0, 8, 7, 14],
  ];

  it.each(expectedBalances)(
    'matches expected leave usage and balances for %s',
    (empId, clNov, slNov, elNov, clBal, slBal, elBal) => {
      const res = calculateLeaveBalances(
        empId,
        seed.leaves,
        seed.leaveUsedTillOct,
        seed.settings
      );
      expect(res.novUsed.CL).toBe(clNov);
      expect(res.novUsed.SL).toBe(slNov);
      expect(res.novUsed.EL).toBe(elNov);
      expect(res.balance.CL).toBe(clBal);
      expect(res.balance.SL).toBe(slBal);
      expect(res.balance.EL).toBe(elBal);
    }
  );

  it('excludes Sundays when counting leave days', () => {
    // 2026-11-14 (Sat) to 2026-11-16 (Mon) includes Sunday 2026-11-15 -> 2 days
    expect(countLeaveDays('2026-11-14', '2026-11-16')).toBe(2);
    // 2026-11-15 alone is Sunday -> 0 days
    expect(countLeaveDays('2026-11-15', '2026-11-15')).toBe(0);
  });

  it('blocks leave requests that exceed remaining balance', () => {
    // EMP006 has 3 CL remaining; requesting 4 days should fail
    const check = validateLeaveRequest(
      {
        empId: 'EMP006',
        type: 'CL',
        from: '2026-11-02',
        to: '2026-11-05',
        reason: 'Extended trip',
      },
      seed.leaves,
      seed.leaveUsedTillOct,
      seed.settings
    );
    expect(check.valid).toBe(false);
    expect(check.days).toBe(4);
    expect(check.available).toBe(3);
    expect(check.errors.balance).toBeTruthy();
  });
});

describe('Payroll & statutory calculations', () => {
  const { byEmployee } = summarizeAllAttendance(
    seed.employees,
    seed.attendance,
    seed.settings
  );
  const payroll = calculatePayrollSummary(
    seed.employees,
    seed.salaryStructures,
    byEmployee,
    seed.settings
  );

  const expectedPayroll = [
    ['EMP001', 28000, 30, 28000, 1920, 0, 200, 0, 25880, 1920, 0, 29920],
    ['EMP004', 24000, 22, 17600, 1232, 0, 0, 0, 16368, 1232, 0, 18832],
    ['EMP005', 100000, 30, 100000, 3000, 0, 200, 0, 96800, 3000, 0, 103000],
    ['EMP008', 19500, 28, 18200, 1176, 137, 0, 1000, 15887, 1176, 592, 19968],
    ['EMP010', 20500, 30, 20500, 1320, 154, 0, 0, 19026, 1320, 667, 22487],
  ];

  it.each(expectedPayroll)(
    'matches expected payroll numbers for %s',
    (
      empId,
      fullGross,
      paidDays,
      earnedGross,
      pfEmp,
      esiEmp,
      pt,
      other,
      netPay,
      pfEr,
      esiEr,
      erCost
    ) => {
      const row = payroll.rows.find((r) => r.empId === empId);
      expect(row).toBeDefined();
      expect(row.fullGross).toBe(fullGross);
      expect(row.paidDays).toBe(paidDays);
      expect(row.earnedGross).toBe(earnedGross);
      expect(row.pfEmployee).toBe(pfEmp);
      expect(row.esiEmployee).toBe(esiEmp);
      expect(row.professionalTax).toBe(pt);
      expect(row.otherDeduction).toBe(other);
      expect(row.netPay).toBe(netPay);
      expect(row.pfEmployer).toBe(pfEr);
      expect(row.esiEmployer).toBe(esiEr);
      expect(row.employerCost).toBe(erCost);
    }
  );

  it('matches payroll totals across all 5 employees', () => {
    expect(payroll.totals.fullGross).toBe(192000);
    expect(payroll.totals.earnedGross).toBe(184300);
    expect(payroll.totals.pfEmployee).toBe(8648);
    expect(payroll.totals.esiEmployee).toBe(291);
    expect(payroll.totals.professionalTax).toBe(400);
    expect(payroll.totals.otherDeduction).toBe(1000);
    expect(payroll.totals.netPay).toBe(173961);
    expect(payroll.totals.pfEmployer).toBe(8648);
    expect(payroll.totals.esiEmployer).toBe(1259);
    expect(payroll.totals.employerCost).toBe(194207);
  });
});

describe('Headcount, onboarding & formatting', () => {
  it('matches expected headcount movement and attrition', () => {
    const hc = calculateHeadcountSummary(seed.employees, seed.month);
    expect(hc.opening).toBe(9);
    expect(hc.joinerCount).toBe(1);
    expect(hc.exitCount).toBe(1);
    expect(hc.closing).toBe(9);
    expect(hc.attritionPct).toBe(11.1);
  });

  it('matches expected onboarding and induction percentages', () => {
    const ob = summarizeOnboarding(seed.onboarding);
    expect(ob.docVerified).toBe(11);
    expect(ob.docTotal).toBe(17);
    expect(ob.docPct).toBe(64.7);
    expect(ob.indDone).toBe(7);
    expect(ob.indTotal).toBe(11);
    expect(ob.indPct).toBe(63.6);
  });

  it('formats Indian currency, dates, and sensitive masks accurately', () => {
    expect(formatCurrency(100000)).toBe('Rs 1,00,000');
    expect(formatDate('2026-11-09')).toBe('09-Nov-2026');
    expect(maskMobile('+91 90000 00001')).toBe('90xxxxx001');
    expect(maskEmail('ananya.rao@example.com')).toBe('anxxxx@example.com');
  });
});

describe('M2 helpers (discrepancies & leave summaries)', () => {
  it('extracts 20 total Absent/Late discrepancies (15 LP + 5 A) from seed attendance', () => {
    const list = extractDiscrepancies(seed.employees, seed.attendance, seed.month);
    const lateCount = list.filter((d) => d.code === 'LP').length;
    const absentCount = list.filter((d) => d.code === 'A').length;
    expect(lateCount).toBe(15);
    expect(absentCount).toBe(5);
    expect(list.length).toBe(20);
  });

  it('summarizes November leave totals by type and computes month indices', () => {
    const totals = summarizeLeavesByType(seed.leaves);
    expect(totals).toEqual({ CL: 5, SL: 3, EL: 8, total: 16 });
    expect(generateNextLeaveId(seed.leaves)).toBe('L009');
    // 2026-11-14 (Sat, index 13) to 2026-11-16 (Mon, index 15), skipping Sunday Nov 15
    expect(getLeaveDayIndicesInMonth('2026-11-14', '2026-11-16', '2026-11')).toEqual([13, 15]);
  });
});

describe('M3 helpers (Indian words & onboarding checklist)', () => {
  it('converts net pay numbers into Indian rupee words', () => {
    expect(numberToIndianWords(15887)).toBe(
      'Rupees Fifteen Thousand Eight Hundred Eighty Seven Only'
    );
    expect(numberToIndianWords(173961)).toBe(
      'Rupees One Lakh Seventy Three Thousand Nine Hundred Sixty One Only'
    );
    expect(numberToIndianWords(96800)).toBe(
      'Rupees Ninety Six Thousand Eight Hundred Only'
    );
  });

  it('creates a default onboarding checklist with 18 document items and 11 induction items', () => {
    const fresh = createDefaultOnboardingChecklist('EMP011', seed.onboarding);
    expect(fresh.employeeId).toBe('EMP011');
    expect(fresh.documents.length).toBe(18);
    expect(fresh.induction.length).toBe(11);
    const sysItem = fresh.documents.find((d) => d.item === 'Employee code created in HRMS');
    expect(sysItem.status).toBe('Verified');
  });
});

describe('M4 helpers (dashboard, 5 reports & ExcelJS export)', () => {
  const mockState = {
    ...seed,
    payrollStatus: 'Draft',
  };

  it('computes dashboard KPIs and needs-attention items accurately', () => {
    const dash = buildDashboardData(mockState);
    expect(dash.kpis.headcount).toBe(10);
    expect(dash.kpis.avgAttendancePct).toBe(98.0);
    expect(dash.kpis.leaveDaysTaken).toBe(16);
    expect(dash.kpis.netPayroll).toBe(173961);
    expect(dash.kpis.pendingOnboardingItems).toBe(6);
    expect(dash.needsAttention.length).toBeGreaterThanOrEqual(5);
  });

  it('builds all 5 reports and exports a valid ExcelJS buffer', async () => {
    const reports = buildFiveReports(mockState);
    expect(reports.employeeMaster.length).toBe(10);
    expect(reports.monthlyAttendance.length).toBe(10);
    expect(reports.payrollSummary.rows.length).toBe(5);
    expect(reports.headcount.attritionPct).toBe(11.1);

    const buffer = await buildReportWorkbook({
      sheetName: 'Payroll Summary',
      title: 'PeopleDesk HRMS - Payroll Summary (Nov 2026)',
      columns: [
        { key: 'empId', label: 'Emp ID' },
        { key: 'name', label: 'Employee' },
        { key: 'netPay', label: 'Net Pay (Rs)', align: 'right' },
      ],
      rows: reports.payrollSummary.rows,
      footerRow: {
        empId: 'TOTAL',
        name: '',
        netPay: reports.payrollSummary.totals.netPay,
      },
    });
    expect(buffer.byteLength).toBeGreaterThan(2000);
  });
});
