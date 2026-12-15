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
  generateCompanyEmployeeId,
  maskBankAccount,
  maskEmail,
  maskMobile,
  maskPan,
  numberToIndianWords,
} from '../formatters.js';
import {
  buildEmployeeMasterWorkbook,
  buildOrgHierarchyGraph,
  getEmployeeDocumentsList,
  parseCsvText,
  validateBulkEmployeeRows,
} from '../orgChart.js';
import {
  buildAttendanceCalendarEvents,
  buildLeaveCalendarEvents,
  buildLiveWhoIsInBoard,
  calculateTotalBreakMinutes,
} from '../attendanceCalendar.js';
import { createInitialMultiCompanyState, DEMO_ACCOUNTS } from '../../data/demoCompanies.js';
import {
  canApproveRequest,
  computePunchMetrics,
  countLeaveDaysV2,
  findTeammatesOnLeave,
  getMonthsTouchedByRange,
  getTeamSubtreeIds,
  isPayrollMonthLocked,
  summarizeMonthAttendance,
  validateLeaveRequestV2,
  wouldCreateManagerCycle,
} from '../v2Rules.js';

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
  }, 15000);
});

describe('v2 Multi-Company Dataset & SaaS Business Rules', () => {
  const root = createInitialMultiCompanyState();
  const compA = root.companies.comp_nexacore;
  const compB = root.companies.comp_veridian;

  it('creates 2 isolated companies with 40 employees in Company A 4-level hierarchy', () => {
    expect(Object.keys(root.companies)).toEqual(['comp_nexacore', 'comp_veridian']);
    expect(compA.employees.length).toBe(40);
    expect(compB.employees.length).toBe(12);
    expect(DEMO_ACCOUNTS.length).toBe(8);

    // 4-level hierarchy check
    const levels = new Set(compA.employees.map((e) => e.level));
    expect(levels).toEqual(new Set([1, 2, 3, 4]));

    // Zero employee ID overlap between Company A and Company B
    const idsA = new Set(compA.employees.map((e) => e.id));
    for (const emp of compB.employees) {
      expect(idsA.has(emp.id)).toBe(false);
    }

    // Preserves EMP001-EMP010 November 2026 numbers unchanged (and all 40 have salary structures)
    expect(Object.keys(compA.salaryStructures).length).toBe(40);
    const coreTen = compA.employees.slice(0, 10);
    const baselineFiveStructs = Object.fromEntries(
      Object.keys(seed.salaryStructures).map((id) => [id, compA.salaryStructures[id]])
    );
    const corePayroll = calculatePayrollSummary(
      coreTen,
      baselineFiveStructs,
      summarizeAllAttendance(coreTen, compA.attendanceByMonth['2026-11'], compA.settings).byEmployee,
      compA.settings
    );
    expect(corePayroll.totals.netPay).toBe(173961);
    expect(corePayroll.rows.find((r) => r.empId === 'EMP008').netPay).toBe(15887);
    expect(corePayroll.rows.find((r) => r.empId === 'EMP005').pfEmployee).toBe(3000);
    expect(corePayroll.rows.find((r) => r.empId === 'EMP004').netPay).toBe(16368);
  });

  it('supports 28, 30, and 31-day months and cross-month leave spans', () => {
    expect(summarizeMonthAttendance(compA.employees, compA.attendanceByMonth['2026-10'], '2026-10', compA.settings).daysInMonth).toBe(31);
    expect(summarizeMonthAttendance(compA.employees, compA.attendanceByMonth['2026-11'], '2026-11', compA.settings).daysInMonth).toBe(30);
    expect(summarizeMonthAttendance(compA.employees, {}, '2027-02', compA.settings).daysInMonth).toBe(28);

    expect(getMonthsTouchedByRange('2026-11-28', '2026-12-02')).toEqual(['2026-11', '2026-12']);
    expect(countLeaveDaysV2('2026-12-24', '2026-12-26', { holidays: compA.holidays })).toBe(2); // skips Dec 25 Christmas
    expect(countLeaveDaysV2('2026-12-18', '2026-12-18', { isHalfDay: true })).toBe(0.5);
  });

  it('enforces pending leave reservation, overlap, month lock, self-approval, and circular manager guards', () => {
    // Pending leave L009 (EMP006 SL 2 days) reserves balance and blocks overlap
    const overlapCheck = validateLeaveRequestV2(
      { empId: 'EMP006', type: 'SL', from: '2026-12-15', to: '2026-12-16', reason: 'Test' },
      { leaves: compA.leaves, leaveUsedTillOct: compA.leaveUsedTillOct, settings: compA.settings, holidays: compA.holidays, payrollRuns: compA.payrollRuns }
    );
    expect(overlapCheck.valid).toBe(false);
    expect(overlapCheck.errors.overlap).toBeTruthy();

    // Locked October payroll blocks October leave requests
    expect(isPayrollMonthLocked(compA.payrollRuns, '2026-10')).toBe(true);
    const lockedCheck = validateLeaveRequestV2(
      { empId: 'EMP008', type: 'CL', from: '2026-10-15', to: '2026-10-15', reason: 'Backdated' },
      { leaves: compA.leaves, leaveUsedTillOct: compA.leaveUsedTillOct, settings: compA.settings, holidays: compA.holidays, payrollRuns: compA.payrollRuns }
    );
    expect(lockedCheck.valid).toBe(false);
    expect(lockedCheck.errors.lock).toBeTruthy();

    // Self-approval blocked
    expect(canApproveRequest('EMP008', 'EMP008')).toBe(false);
    expect(canApproveRequest('EMP007', 'EMP008')).toBe(true);

    // Circular reporting blocked (CEO EMP011 cannot report to EMP005)
    expect(wouldCreateManagerCycle(compA.employees, 'EMP011', 'EMP005')).toBe(true);
    expect(wouldCreateManagerCycle(compA.employees, 'EMP008', 'EMP005')).toBe(false);

    // Manager subtree & teammates away detection
    const arjunTeam = getTeamSubtreeIds(compA.employees, 'EMP005');
    expect(arjunTeam).toContain('EMP006');
    expect(arjunTeam).toContain('EMP026');
    const peersAway = findTeammatesOnLeave('EMP026', '2026-12-14', '2026-12-15', compA.employees, compA.leaves);
    expect(peersAway.some((p) => p.empId === 'EMP006')).toBe(true);

    // Punch shift late mark & hours calculation
    expect(computePunchMetrics('09:15', '18:30', '09:30', 15)).toEqual({ workedHours: 9.25, isLate: false, code: 'P' });
    expect(computePunchMetrics('09:50', '18:50', '09:30', 15)).toEqual({ workedHours: 9, isLate: true, code: 'LP' });
  });
});

describe('M2 Org Chart Hierarchy, Bulk Import Preview & Privacy Masking', () => {
  const root = createInitialMultiCompanyState();
  const compA = root.companies.comp_nexacore;
  const compB = root.companies.comp_veridian;

  it('builds a clean single-root 4-level React Flow org tree with zero node collisions', () => {
    const graph = buildOrgHierarchyGraph(compA.employees);
    expect(graph.stats.totalNodes).toBe(40); // 39 Active + 1 Notice Period (EMP009)
    expect(graph.stats.maxDepth).toBe(4);
    expect(graph.nodes.filter((n) => n.position.y === 0).length).toBe(1); // Single CEO root

    // When a manager exits (EMP009 -> Exited), their report (EMP010) attaches safely under VP Operations EMP016
    const withExitedMgr = compA.employees.map((e) =>
      e.id === 'EMP009' ? { ...e, status: 'Exited' } : e
    );
    const activeOnlyGraph = buildOrgHierarchyGraph(withExitedMgr);
    expect(activeOnlyGraph.stats.totalNodes).toBe(39);
    expect(activeOnlyGraph.edges.some((e) => e.source === 'EMP016' && e.target === 'EMP010')).toBe(true);

    // Ensure compact total tree width and zero overlapping 246x96 cards
    const maxX = Math.max(...graph.nodes.map((n) => n.position.x));
    expect(maxX).toBeLessThan(3800);
    for (let i = 0; i < graph.nodes.length; i += 1) {
      for (let j = i + 1; j < graph.nodes.length; j += 1) {
        const a = graph.nodes[i].position;
        const b = graph.nodes[j].position;
        const overlapsX = Math.abs(a.x - b.x) < 246;
        const overlapsY = Math.abs(a.y - b.y) < 96;
        expect(overlapsX && overlapsY).toBe(false);
      }
    }

    // Branch collapse hides subtree cleanly
    const collapsedGraph = buildOrgHierarchyGraph(compA.employees, {
      collapsedIds: ['EMP014'],
    });
    expect(collapsedGraph.nodes.some((n) => n.id === 'EMP005')).toBe(false);
    expect(collapsedGraph.stats.totalNodes).toBeLessThan(graph.stats.totalNodes);

    // Search highlights matching leaf and full reporting chain up to CEO
    const searched = buildOrgHierarchyGraph(compA.employees, { searchQuery: 'Karthik' });
    expect(searched.matchingIds).toContain('EMP008');
    expect(searched.highlightedIds).toEqual(expect.arrayContaining(['EMP008', 'EMP007', 'EMP015', 'EMP011']));
  });

  it('validates CSV/Excel bulk employee import rows row-by-row and exports clean workbooks', async () => {
    expect(generateCompanyEmployeeId(compA.employees)).toBe('EMP041');
    expect(generateCompanyEmployeeId(compB.employees)).toBe('VR013');
    expect(maskPan('ABCDE1234F')).toBe('ABxxxxx34F');
    expect(maskBankAccount('998877664101')).toBe('XXXX-XXXX-4101');

    const csv = [
      'Name,Designation,Department,Email,Mobile,Joining Date,Location,Manager,Basic Salary',
      'Meera Kulkarni,QA Lead,IT,meera.k@nexacore.demo,9876540123,2026-12-15,Bengaluru,Arjun Reddy,30000',
      ',Analyst,IT,ceo@nexacore.demo,123,bad-date,Mumbai,Unknown Boss,2000',
    ].join('\n');

    const parsed = parseCsvText(csv);
    expect(parsed.length).toBe(2);

    const preview = validateBulkEmployeeRows(parsed, compA.employees, compA.departments);
    expect(preview.validCount).toBe(1);
    expect(preview.errorCount).toBe(1);
    expect(preview.rows[0].assignedId).toBe('EMP041');
    expect(preview.rows[0].employeeRecord.managerId).toBe('EMP005');
    expect(preview.rows[0].employeeRecord.salaryStructure.basic).toBe(30000);
    expect(preview.rows[1].errors.length).toBeGreaterThanOrEqual(4);

    const docs = getEmployeeDocumentsList(compA.employees.find((e) => e.id === 'EMP004'), compA.onboardings, compA.onboarding);
    expect(docs.length).toBeGreaterThanOrEqual(5);

    const xlsxBuf = await buildEmployeeMasterWorkbook(compA.employees, compA.salaryStructures, {
      companyName: compA.name,
    });
    expect(xlsxBuf.byteLength).toBeGreaterThan(2500);
  });
});

describe('M3 Live Attendance, Breaks, Who-Is-In & FullCalendar Leave Rules', () => {
  const root = createInitialMultiCompanyState();
  const compA = root.companies.comp_nexacore;

  it('deducts break minutes accurately when computing worked hours and builds Who Is In board', () => {
    const breakMins = calculateTotalBreakMinutes([
      { startAt: '2026-12-14T13:00:00', endAt: '2026-12-14T13:45:00' },
    ]);
    expect(breakMins).toBe(45);
    expect(computePunchMetrics('09:15', '18:30', '09:30', 15, breakMins)).toEqual({
      workedHours: 8.5,
      isLate: false,
      code: 'P',
    });

    const punchesToday = {
      ...compA.punchesByDate['2026-12-14'],
      EMP008: {
        empId: 'EMP008',
        date: '2026-12-14',
        checkInAt: '2026-12-14T09:20:00',
        checkOutAt: null,
        isLate: false,
        breaks: [{ startAt: '2026-12-14T13:00:00', endAt: null }],
        locationNote: 'Bengaluru Office',
      },
    };
    const board = buildLiveWhoIsInBoard({
      employees: compA.employees,
      punchesToday,
      monthAttendanceMap: compA.attendanceByMonth['2026-12'],
      dayIndex: 13,
      shifts: compA.shifts,
    });
    expect(board.summary.total).toBe(40);
    expect(board.summary.onBreak).toBe(1);
    expect(board.entries.find((e) => e.empId === 'EMP008').boardStatus).toBe('On Break');
  });

  it('generates color-coded leave calendar events, supports exclusive FullCalendar end dates, and validates approval balance excluding self', () => {
    const eventsCompany = buildLeaveCalendarEvents({
      leaves: compA.leaves,
      holidays: compA.holidays,
      employees: compA.employees,
      scope: 'company',
    });
    const l009 = eventsCompany.find((ev) => ev.id === 'leave-L009');
    expect(l009.backgroundColor).toBe('#D97706'); // SL -> Amber
    expect(l009.end).toBe('2026-12-16'); // Inclusive Dec 15 -> exclusive Dec 16

    const eventsSelf = buildLeaveCalendarEvents({
      leaves: compA.leaves,
      holidays: compA.holidays,
      employees: compA.employees,
      scope: 'self',
      viewerEmpId: 'EMP008',
    });
    expect(eventsSelf.some((ev) => ev.id === 'leave-L013')).toBe(true);
    expect(eventsSelf.some((ev) => ev.id === 'leave-L009')).toBe(false);

    // Recheck pending request at approval ignoring its own reservation succeeds
    const req = compA.leaves.find((l) => l.id === 'L009');
    const approvalRecheck = validateLeaveRequestV2(req, {
      leaves: compA.leaves,
      leaveUsedTillOct: compA.leaveUsedTillOct,
      settings: compA.settings,
      holidays: compA.holidays,
      payrollRuns: compA.payrollRuns,
      ignoreRequestId: req.id,
    });
    expect(approvalRecheck.valid).toBe(true);

    // Attendance calendar handles 28-day Feb month cleanly
    const febEvents = buildAttendanceCalendarEvents({
      employee: compA.employees[0],
      monthStr: '2027-02',
      monthAttendanceRow: Array(28).fill('P'),
      holidays: compA.holidays,
    });
    expect(febEvents.length).toBe(28);
  });
});
