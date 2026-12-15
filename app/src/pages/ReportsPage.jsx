import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Printer,
  Search,
  TrendingDown,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { Badge, Button, Card, StatCard, Table, Tabs } from '../components/ui/index.js';
import { buildFiveReports, buildReportWorkbook } from '../lib/reports.js';
import { formatCurrency, formatIndianNumber, formatPercent } from '../lib/formatters.js';

function triggerDownload(buffer, filename) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const REPORT_TABS = [
  { id: 'master', label: 'Employee Master' },
  { id: 'attendance', label: 'Monthly Attendance' },
  { id: 'leave', label: 'Leave Summary' },
  { id: 'payroll', label: 'Payroll Summary' },
  { id: 'movement', label: 'New Joiners & Exits' },
];

export function ReportsPage() {
  const { state, logAudit } = useHrms();
  const [activeTab, setActiveTab] = useState('master');
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);
  const [exportBanner, setExportBanner] = useState('');

  const reports = useMemo(() => buildFiveReports(state), [state]);

  const filterRows = (rows) => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.empId, r.name, r.department, r.designation, r.status, r.flags, r.movementType]
        .filter(Boolean)
        .some((val) => String(val).toLowerCase().includes(q))
    );
  };

  const empIdCell = (r) => (
    <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-1 rounded-md">
      {r.empId}
    </span>
  );

  const masterColumns = [
    { key: 'empId', label: 'Emp ID', render: empIdCell },
    { key: 'name', label: 'Name', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'designation', label: 'Designation' },
    { key: 'department', label: 'Department' },
    { key: 'joiningDate', label: 'Joining Date' },
    { key: 'employmentType', label: 'Type' },
    { key: 'location', label: 'Location' },
    { key: 'manager', label: 'Manager' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => (
        <Badge
          tone={r.status === 'Active' ? 'green' : r.status === 'Notice Period' ? 'amber' : 'grey'}
          dot
        >
          {r.status}
        </Badge>
      ),
    },
    { key: 'lastWorkingDay', label: 'Last Working Day' },
  ];

  const attendanceColumns = [
    { key: 'empId', label: 'Emp ID', render: empIdCell },
    { key: 'name', label: 'Employee', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'department', label: 'Department' },
    { key: 'workingDays', label: 'Working', align: 'right' },
    { key: 'present', label: 'Present', align: 'right' },
    { key: 'late', label: 'Late', align: 'right' },
    { key: 'leave', label: 'Leave', align: 'right' },
    { key: 'absent', label: 'Absent', align: 'right' },
    { key: 'unpaidDays', label: 'Unpaid', align: 'right' },
    {
      key: 'attendancePct',
      label: 'Attendance %',
      align: 'right',
      excelValue: (r) => `${r.attendancePct.toFixed(1)}%`,
      render: (r) => (
        <span
          className={
            r.attendancePct < state.settings.attendanceTarget * 100
              ? 'font-bold text-red-600'
              : 'font-semibold text-emerald-700'
          }
        >
          {formatPercent(r.attendancePct)}
        </span>
      ),
    },
    {
      key: 'presentPct',
      label: 'Present %',
      align: 'right',
      excelValue: (r) => `${r.presentPct.toFixed(1)}%`,
      render: (r) => formatPercent(r.presentPct),
    },
    {
      key: 'flags',
      label: 'Flags',
      render: (r) =>
        r.flags === 'None' ? (
          <span className="text-xs text-slate-400">None</span>
        ) : (
          <Badge tone="red" dot>
            {r.flags}
          </Badge>
        ),
    },
  ];

  const leaveColumns = [
    { key: 'empId', label: 'Emp ID', render: empIdCell },
    { key: 'name', label: 'Employee', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'department', label: 'Department' },
    { key: 'clUsedNov', label: 'CL Used Nov', align: 'right' },
    { key: 'slUsedNov', label: 'SL Used Nov', align: 'right' },
    { key: 'elUsedNov', label: 'EL Used Nov', align: 'right' },
    {
      key: 'clBalance',
      label: 'CL Balance',
      align: 'right',
      render: (r) => <span className="font-semibold text-teal-700">{r.clBalance}</span>,
    },
    {
      key: 'slBalance',
      label: 'SL Balance',
      align: 'right',
      render: (r) => <span className="font-semibold text-amber-700">{r.slBalance}</span>,
    },
    {
      key: 'elBalance',
      label: 'EL Balance',
      align: 'right',
      render: (r) => <span className="font-semibold text-[#1F3A5F]">{r.elBalance}</span>,
    },
  ];

  const payrollColumns = [
    { key: 'empId', label: 'Emp ID', render: empIdCell },
    { key: 'name', label: 'Employee', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'fullGross', label: 'Gross (Full)', align: 'right', render: (r) => formatIndianNumber(r.fullGross) },
    { key: 'paidDays', label: 'Paid Days', align: 'right' },
    { key: 'earnedGross', label: 'Earned Gross', align: 'right', render: (r) => formatIndianNumber(r.earnedGross) },
    { key: 'pfEmployee', label: 'PF Emp', align: 'right', render: (r) => formatIndianNumber(r.pfEmployee) },
    { key: 'esiEmployee', label: 'ESI Emp', align: 'right', render: (r) => formatIndianNumber(r.esiEmployee) },
    { key: 'professionalTax', label: 'PT', align: 'right', render: (r) => formatIndianNumber(r.professionalTax) },
    { key: 'otherDeduction', label: 'Other', align: 'right', render: (r) => formatIndianNumber(r.otherDeduction) },
    {
      key: 'netPay',
      label: 'Net Pay',
      align: 'right',
      render: (r) => <span className="font-bold text-[#0F8B8D]">{formatIndianNumber(r.netPay)}</span>,
    },
    { key: 'pfEmployer', label: 'PF Er', align: 'right', render: (r) => formatIndianNumber(r.pfEmployer) },
    { key: 'esiEmployer', label: 'ESI Er', align: 'right', render: (r) => formatIndianNumber(r.esiEmployer) },
    { key: 'employerCost', label: 'Employer Cost', align: 'right', render: (r) => formatIndianNumber(r.employerCost) },
  ];

  const movementColumns = [
    {
      key: 'movementType',
      label: 'Movement',
      render: (r) => (
        <Badge tone={r.movementType === 'New Joiner' ? 'green' : 'amber'} dot>
          {r.movementType}
        </Badge>
      ),
    },
    { key: 'empId', label: 'Emp ID', render: empIdCell },
    { key: 'name', label: 'Employee', render: (r) => <span className="font-semibold text-slate-900">{r.name}</span> },
    { key: 'department', label: 'Department' },
    { key: 'designation', label: 'Designation' },
    { key: 'date', label: 'Effective Date' },
    { key: 'remarks', label: 'Remarks / Reason' },
  ];

  const movementRows = useMemo(
    () => [
      ...reports.joinersRows.map((r) => ({ ...r, movementType: 'New Joiner' })),
      ...reports.exitsRows.map((r) => ({ ...r, movementType: 'Exit' })),
    ],
    [reports.joinersRows, reports.exitsRows]
  );

  const visibleMaster = useMemo(() => filterRows(reports.employeeMaster), [reports.employeeMaster, search]);
  const visibleAttendance = useMemo(() => filterRows(reports.monthlyAttendance), [reports.monthlyAttendance, search]);
  const visibleLeave = useMemo(() => filterRows(reports.leaveSummary), [reports.leaveSummary, search]);
  const visiblePayroll = useMemo(() => filterRows(reports.payrollSummary.rows), [reports.payrollSummary.rows, search]);
  const visibleMovement = useMemo(() => filterRows(movementRows), [movementRows, search]);

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      let config;
      if (activeTab === 'master') {
        config = {
          sheetName: 'R1 Employee Master',
          title: 'PeopleDesk HRMS — R1: Employee Master (November 2026)',
          filename: 'R1_Employee_Master_Nov2026.xlsx',
          columns: masterColumns,
          rows: reports.employeeMaster,
        };
      } else if (activeTab === 'attendance') {
        config = {
          sheetName: 'R2 Monthly Attendance',
          title: `PeopleDesk HRMS — R2: Monthly Attendance (Avg ${reports.attendanceAvgPct.toFixed(1)}%)`,
          filename: 'R2_Monthly_Attendance_Nov2026.xlsx',
          columns: attendanceColumns,
          rows: reports.monthlyAttendance,
        };
      } else if (activeTab === 'leave') {
        config = {
          sheetName: 'R3 Leave Summary',
          title: 'PeopleDesk HRMS — R3: Leave Summary & Balances (November 2026)',
          filename: 'R3_Leave_Summary_Nov2026.xlsx',
          columns: leaveColumns,
          rows: reports.leaveSummary,
        };
      } else if (activeTab === 'payroll') {
        const t = reports.payrollSummary.totals;
        config = {
          sheetName: 'R4 Payroll Summary',
          title: 'PeopleDesk HRMS — R4: Payroll Summary (November 2026)',
          filename: 'R4_Payroll_Summary_Nov2026.xlsx',
          columns: payrollColumns,
          rows: reports.payrollSummary.rows,
          footerRow: {
            empId: 'TOTAL',
            name: '',
            fullGross: t.fullGross,
            paidDays: '',
            earnedGross: t.earnedGross,
            pfEmployee: t.pfEmployee,
            esiEmployee: t.esiEmployee,
            professionalTax: t.professionalTax,
            otherDeduction: t.otherDeduction,
            netPay: t.netPay,
            pfEmployer: t.pfEmployer,
            esiEmployer: t.esiEmployer,
            employerCost: t.employerCost,
          },
        };
      } else {
        config = {
          sheetName: 'R5 Joiners & Exits',
          title: `PeopleDesk HRMS — R5: New Joiners & Exits (Attrition ${reports.headcount.attritionPct}%)`,
          filename: 'R5_Joiners_and_Exits_Nov2026.xlsx',
          columns: movementColumns,
          rows: movementRows,
        };
      }

      const buffer = await buildReportWorkbook(config);
      triggerDownload(buffer, config.filename);
      logAudit('Export Report', config.sheetName, '-', config.filename);
      setExportBanner(`Exported ${config.filename} (${config.rows.length} rows) and logged to Audit Trail.`);
    } catch (error) {
      setExportBanner(`Excel export failed: ${error?.message || 'Unexpected workbook error'}`);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5">
      {exportBanner && (
        <div className="no-print flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {exportBanner}
          </span>
          <button
            type="button"
            onClick={() => setExportBanner('')}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Tabs & Export Action Header */}
      <Card className="no-print" bodyClassName="py-3 px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs
            activeTab={activeTab}
            onChange={(tab) => {
              setActiveTab(tab);
              setSearch('');
            }}
            tabs={REPORT_TABS}
          />

          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter table..."
                aria-label="Filter active report"
                className="pl-8 pr-3 py-1.5 w-44 rounded-xl border border-slate-200 text-xs bg-slate-50/60 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>

            <Button variant="secondary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print / PDF
            </Button>
            <Button size="sm" onClick={handleExportExcel} disabled={exporting}>
              <Download className="h-4 w-4" />
              {exporting ? 'Exporting...' : 'Export to Excel'}
            </Button>
          </div>
        </div>
      </Card>

      {activeTab === 'master' && (
        <Card
          title="R1: Employee Master Report"
          subtitle={`Total active & notice-period roster: ${reports.employeeMaster.length} employees`}
          action={<Badge tone="navy">{visibleMaster.length} records</Badge>}
        >
          <Table compact columns={masterColumns} data={visibleMaster} keyField="empId" />
        </Card>
      )}

      {activeTab === 'attendance' && (
        <Card
          title="R2: Monthly Attendance Report (November 2026)"
          subtitle={`Company average attendance: ${formatPercent(reports.attendanceAvgPct)} · Total late marks: ${reports.totalLateMarks} · Total absent days: ${reports.totalAbsentDays}`}
          action={<Badge tone="teal">Avg {formatPercent(reports.attendanceAvgPct)}</Badge>}
        >
          <Table compact columns={attendanceColumns} data={visibleAttendance} keyField="empId" />
        </Card>
      )}

      {activeTab === 'leave' && (
        <Card
          title="R3: Leave Summary & Balances Report"
          subtitle="Entitlements: CL 12, SL 12, EL 15 · All leave counts exclude Sundays"
          action={<Badge tone="navy">{visibleLeave.length} employees</Badge>}
        >
          <Table compact columns={leaveColumns} data={visibleLeave} keyField="empId" />
        </Card>
      )}

      {activeTab === 'payroll' && (
        <Card
          title="R4: Payroll Summary Report (Rs)"
          subtitle={`Status: ${state.payrollStatus} · PF Payable: ${formatCurrency(reports.payrollSummary.pfPayableTotal)} · ESI Payable: ${formatCurrency(reports.payrollSummary.esiPayableTotal)} · PT: ${formatCurrency(reports.payrollSummary.ptPayableTotal)}`}
          action={
            <Badge tone={state.payrollStatus === 'Paid' ? 'green' : state.payrollStatus === 'Processed' ? 'navy' : 'amber'} dot>
              {state.payrollStatus}
            </Badge>
          }
        >
          <Table
            compact
            columns={payrollColumns}
            data={visiblePayroll}
            keyField="empId"
            footer={
              !search.trim() ? (
                <tr className="text-[13px]">
                  <td className="px-2 py-2.5 text-[#1F3A5F]" colSpan={2}>
                    TOTAL
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.fullGross)}
                  </td>
                  <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.earnedGross)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.pfEmployee)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.esiEmployee)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.professionalTax)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.otherDeduction)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-[#0F8B8D]">
                    {formatIndianNumber(reports.payrollSummary.totals.netPay)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.pfEmployer)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.esiEmployer)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(reports.payrollSummary.totals.employerCost)}
                  </td>
                </tr>
              ) : null
            }
          />
        </Card>
      )}

      {activeTab === 'movement' && (
        <div className="space-y-5">
          <div className="grid grid-cols-5 gap-4">
            <StatCard
              label="Opening Headcount"
              value={reports.headcount.opening}
              subtext="As of 01-Nov-2026"
              icon={Users}
              tone="navy"
            />
            <StatCard
              label="New Joiners"
              value={reports.headcount.joinerCount}
              subtext="Joined in Nov 2026"
              icon={UserPlus}
              tone="green"
            />
            <StatCard
              label="Exits"
              value={reports.headcount.exitCount}
              subtext="Last day in Nov 2026"
              icon={UserMinus}
              tone="amber"
            />
            <StatCard
              label="Closing Headcount"
              value={reports.headcount.closing}
              subtext="Opening + Joiners − Exits"
              icon={Users}
              tone="teal"
            />
            <StatCard
              label="Monthly Attrition %"
              value={formatPercent(reports.headcount.attritionPct)}
              subtext="Exits / Avg Headcount"
              icon={TrendingDown}
              tone="red"
            />
          </div>

          <Card
            title="R5: New Joiners & Exits Detail (November 2026)"
            subtitle="Tracks monthly hiring, separations, exit reasons, and attrition calculation"
            action={<Badge tone="navy">{visibleMovement.length} movements</Badge>}
          >
            <Table
              columns={movementColumns}
              data={visibleMovement}
              keyField="empId"
              emptyMessage="No joiners or exits in this month."
            />
          </Card>
        </div>
      )}
    </div>
  );
}
