import React, { useMemo, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Edit2,
  Eye,
  FileText,
  IndianRupee,
  Info,
  Lock,
  Printer,
  ShieldAlert,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  Modal,
  StatCard,
  Table,
} from '../components/ui/index.js';
import { summarizeAllAttendance } from '../lib/attendance.js';
import { calculateEmployeePayroll, calculatePayrollSummary } from '../lib/payroll.js';
import {
  formatCurrency,
  formatDate,
  formatIndianNumber,
  numberToIndianWords,
} from '../lib/formatters.js';

function statusBadgeTone(status) {
  if (status === 'Paid') return 'green';
  if (status === 'Processed') return 'navy';
  return 'amber';
}

const PAYROLL_STAGES = [
  { id: 'Draft', label: 'Draft & Inputs', desc: 'Editable inputs' },
  { id: 'Processed', label: 'Processed', desc: 'Month locked' },
  { id: 'Paid', label: 'Paid', desc: 'Settled & closed' },
];

export function PayrollPage() {
  const { session, state, dispatch } = useHrms();
  const [payslipEmpId, setPayslipEmpId] = useState(null);
  const [editEmpId, setEditEmpId] = useState(null);
  const [salaryForm, setSalaryForm] = useState(null);
  const [salaryError, setSalaryError] = useState('');
  const [confirmNextStatus, setConfirmNextStatus] = useState(null);
  const [registerFilter, setRegisterFilter] = useState('all');

  const isHrAdmin = session?.role === 'hr_admin';
  const isEmployeeRole = session?.role === 'employee';
  const isLocked = state.payrollStatus !== 'Draft';

  const attendanceSummary = useMemo(
    () =>
      summarizeAllAttendance(state.employees, state.attendance, state.settings),
    [state.employees, state.attendance, state.settings]
  );

  const payroll = useMemo(() => {
    const full = calculatePayrollSummary(
      state.employees,
      state.salaryStructures,
      attendanceSummary.byEmployee,
      state.settings
    );
    if (isEmployeeRole && session?.empId) {
      return {
        ...full,
        rows: full.rows.filter((r) => r.empId === session.empId),
      };
    }
    return full;
  }, [state.employees, state.salaryStructures, attendanceSummary, state.settings, isEmployeeRole, session?.empId]);

  const visibleRows = useMemo(() => {
    if (registerFilter === 'esi') {
      return payroll.rows.filter((r) => r.esiApplicable);
    }
    if (registerFilter === 'prorated') {
      return payroll.rows.filter((r) => r.unpaidDays > 0);
    }
    return payroll.rows;
  }, [payroll.rows, registerFilter]);

  const payslipData = useMemo(() => {
    if (!payslipEmpId) return null;
    const row = payroll.rows.find((r) => r.empId === payslipEmpId);
    const emp = state.employees.find((e) => e.id === payslipEmpId);
    if (!row || !emp) return null;
    return { row, emp };
  }, [payslipEmpId, payroll.rows, state.employees]);

  const liveSalaryPreview = useMemo(() => {
    if (!editEmpId || !salaryForm) return null;
    const attSummary = attendanceSummary.byEmployee[editEmpId] || { unpaidDays: 0 };
    return calculateEmployeePayroll(editEmpId, salaryForm, attSummary, state.settings);
  }, [editEmpId, salaryForm, attendanceSummary, state.settings]);

  const openEditDrawer = (row, e) => {
    e?.stopPropagation();
    if (isLocked) return;
    const struct = state.salaryStructures[row.empId];
    setEditEmpId(row.empId);
    setSalaryForm({ ...struct });
    setSalaryError('');
  };

  const handleSaveSalary = (e) => {
    e.preventDefault();
    const fields = ['basic', 'hra', 'conveyance', 'special', 'otherDeduction'];
    const cleaned = {};
    for (const key of fields) {
      const val = Number(salaryForm[key]);
      if (!Number.isFinite(val) || val < 0) {
        setSalaryError('All salary and deduction fields must be 0 or greater.');
        return;
      }
      cleaned[key] = Math.round(val);
    }

    dispatch({
      type: 'UPDATE_SALARY_STRUCTURE',
      payload: { empId: editEmpId, structure: cleaned },
    });
    setEditEmpId(null);
  };

  const currentStageIndex = PAYROLL_STAGES.findIndex(
    (s) => s.id === state.payrollStatus
  );

  const columns = [
    {
      key: 'empId',
      label: 'Emp ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-1 rounded-md">
          {row.empId}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Employee',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900">{row.name}</div>
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <span>{row.department}</span>
            {row.esiApplicable && (
              <span className="rounded bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#0F8B8D] ring-1 ring-inset ring-teal-600/20">
                ESI
              </span>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'fullGross',
      label: 'Gross (Full)',
      align: 'right',
      render: (row) => formatIndianNumber(row.fullGross),
    },
    {
      key: 'paidDays',
      label: 'Paid Days',
      align: 'right',
      render: (row) => (
        <span
          className={
            row.unpaidDays > 0
              ? 'inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-inset ring-amber-600/20'
              : 'font-medium text-slate-700'
          }
        >
          {row.paidDays}
        </span>
      ),
    },
    {
      key: 'earnedGross',
      label: 'Earned Gross',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-slate-900">
          {formatIndianNumber(row.earnedGross)}
        </span>
      ),
    },
    {
      key: 'pfEmployee',
      label: 'PF Emp',
      align: 'right',
      render: (row) => formatIndianNumber(row.pfEmployee),
    },
    {
      key: 'esiEmployee',
      label: 'ESI Emp',
      align: 'right',
      render: (row) => formatIndianNumber(row.esiEmployee),
    },
    {
      key: 'professionalTax',
      label: 'PT',
      align: 'right',
      render: (row) => formatIndianNumber(row.professionalTax),
    },
    {
      key: 'otherDeduction',
      label: 'Other',
      align: 'right',
      render: (row) => formatIndianNumber(row.otherDeduction),
    },
    {
      key: 'netPay',
      label: 'Net Pay',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-[#0F8B8D]">{formatIndianNumber(row.netPay)}</span>
      ),
    },
    {
      key: 'pfEmployer',
      label: 'PF Er',
      align: 'right',
      render: (row) => formatIndianNumber(row.pfEmployer),
    },
    {
      key: 'esiEmployer',
      label: 'ESI Er',
      align: 'right',
      render: (row) => formatIndianNumber(row.esiEmployer),
    },
    {
      key: 'employerCost',
      label: 'Employer Cost',
      align: 'right',
      render: (row) => (
        <span className="font-semibold text-slate-800">
          {formatIndianNumber(row.employerCost)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            size="sm"
            variant="ghost"
            onClick={(e) => {
              e.stopPropagation();
              setPayslipEmpId(row.empId);
            }}
          >
            <FileText className="h-3.5 w-3.5" />
            Payslip
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={isLocked || !isHrAdmin}
            onClick={(e) => openEditDrawer(row, e)}
            title={!isHrAdmin ? 'HR Admin only' : isLocked ? 'Month locked' : 'Edit salary structure'}
          >
            <Edit2 className="h-3.5 w-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  const editedEmp = state.employees.find((e) => e.id === editEmpId);
  const employerCostTotal = payroll.totals.employerCost || 1;
  const remittanceItems = [
    {
      label: 'Provident Fund (EPF) Payable',
      sub: `Employee (${formatCurrency(payroll.totals.pfEmployee)}) + Employer (${formatCurrency(
        payroll.totals.pfEmployer
      )})`,
      amount: payroll.pfPayableTotal,
      barColor: 'bg-[#1F3A5F]',
    },
    {
      label: 'ESIC Payable',
      sub: `Employee (${formatCurrency(payroll.totals.esiEmployee)}) + Employer (${formatCurrency(
        payroll.totals.esiEmployer
      )})`,
      amount: payroll.esiPayableTotal,
      barColor: 'bg-[#0F8B8D]',
    },
    {
      label: 'Professional Tax (PT) Payable',
      sub: `Applied where earned gross >= ${formatCurrency(
        state.settings.professionalTaxThreshold
      )}`,
      amount: payroll.ptPayableTotal,
      barColor: 'bg-amber-500',
    },
  ];

  return (
    <>
      <div className={payslipData ? 'no-print space-y-5' : 'space-y-5'}>
        {/* Interactive Status Workflow Stepper */}
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 flex-1 min-w-0">
              <div className="space-y-1 shrink-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cycle Status
                </div>
                <Badge tone={statusBadgeTone(state.payrollStatus)} dot>
                  {isLocked && <Lock className="h-3 w-3" />}
                  {state.payrollStatus}
                </Badge>
              </div>

              <div className="flex items-center gap-2 flex-1 min-w-[380px] max-w-xl">
                {PAYROLL_STAGES.map((stage, idx) => {
                  const isDone =
                    idx < currentStageIndex || state.payrollStatus === 'Paid';
                  const isCurrent = idx === currentStageIndex;
                  return (
                    <React.Fragment key={stage.id}>
                      <div
                        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 flex-1 min-w-0 transition-all ${
                          isCurrent
                            ? 'border-[#0F8B8D]/50 bg-teal-50/60 shadow-2xs'
                            : isDone
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-slate-200/80 bg-slate-50/60'
                        }`}
                      >
                        <div
                          className={`h-6 w-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : isCurrent
                              ? 'bg-[#0F8B8D] text-white'
                              : 'bg-slate-200 text-slate-500'
                          }`}
                        >
                          {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 truncate">
                            {stage.label}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">
                            {stage.desc}
                          </div>
                        </div>
                      </div>
                      {idx < PAYROLL_STAGES.length - 1 && (
                        <div
                          className={`h-0.5 w-3 rounded-full shrink-0 ${
                            idx < currentStageIndex ? 'bg-emerald-500' : 'bg-slate-200'
                          }`}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {isHrAdmin && state.payrollStatus === 'Draft' && (
                <Button onClick={() => setConfirmNextStatus('Processed')}>
                  <Lock className="h-4 w-4" />
                  Process & Lock Payroll
                </Button>
              )}
              {isHrAdmin && state.payrollStatus === 'Processed' && (
                <Button variant="navy" onClick={() => setConfirmNextStatus('Paid')}>
                  <CheckCircle2 className="h-4 w-4" />
                  Mark as Paid
                </Button>
              )}
              {state.payrollStatus === 'Paid' && (
                <Badge tone="green" dot>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {state.month} Payroll Paid & Locked
                </Badge>
              )}
            </div>
          </div>

          {isLocked && (
            <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50/90 px-3.5 py-2.5 text-xs text-slate-700">
              <Lock className="h-3.5 w-3.5 text-[#1F3A5F] shrink-0" />
              <span>
                November 2026 payroll is <strong>{state.payrollStatus}</strong> and locked.
                Salary structures cannot be edited unless demo data is reset.
              </span>
            </div>
          )}
        </Card>

        {/* Top KPI Cards (hidden when Employee views own single payslip row) */}
        {!isEmployeeRole && (
          <div className="grid grid-cols-4 gap-4">
            <StatCard
              label={`Total Net Pay (${payroll.rows.length} Employees)`}
              value={formatCurrency(payroll.totals.netPay)}
              subtext={`Earned gross: ${formatCurrency(payroll.totals.earnedGross)}`}
              icon={IndianRupee}
              tone="teal"
            />
            <StatCard
              label="PF Payable (Emp + Er)"
              value={formatCurrency(payroll.pfPayableTotal)}
              subtext={`${formatCurrency(payroll.totals.pfEmployee)} + ${formatCurrency(
                payroll.totals.pfEmployer
              )} · Due 15th next month`}
              icon={Building2}
              tone="navy"
            />
            <StatCard
              label="ESI Payable (Emp + Er)"
              value={formatCurrency(payroll.esiPayableTotal)}
              subtext={`${formatCurrency(payroll.totals.esiEmployee)} + ${formatCurrency(
                payroll.totals.esiEmployer
              )} · Due 15th next month`}
              icon={ShieldAlert}
              tone="amber"
            />
            <StatCard
              label="Total Employer Cost"
              value={formatCurrency(payroll.totals.employerCost)}
              subtext={`PT payable: ${formatCurrency(payroll.ptPayableTotal)}`}
              icon={CheckCircle2}
              tone="green"
            />
          </div>
        )}

        {/* Payroll Register Table */}
        <Card
          title={isEmployeeRole ? `My Payslip (${state.month})` : `${state.month} Payroll Register (Rs)`}
          subtitle="Click any employee row to open their printable payslip. All figures follow Settings and Attendance unpaid days."
          action={
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 border border-slate-200/60">
              {[
                { id: 'all', label: `All (${payroll.rows.length})` },
                {
                  id: 'esi',
                  label: `ESI Eligible (${payroll.rows.filter((r) => r.esiApplicable).length})`,
                },
                {
                  id: 'prorated',
                  label: `Prorated (${payroll.rows.filter((r) => r.unpaidDays > 0).length})`,
                },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRegisterFilter(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                    registerFilter === opt.id
                      ? 'bg-white text-[#1F3A5F] shadow-xs ring-1 ring-slate-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          }
        >
          <Table
            compact
            columns={columns}
            data={visibleRows}
            keyField="empId"
            onRowClick={(row) => setPayslipEmpId(row.empId)}
            footer={
              !isEmployeeRole && registerFilter === 'all' ? (
                <tr className="text-[13px]">
                  <td className="px-2 py-2.5 text-[#1F3A5F]" colSpan={2}>
                    TOTAL ({payroll.rows.length} Employees)
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.fullGross)}
                  </td>
                  <td className="px-2 py-2.5 text-right text-slate-400">—</td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.earnedGross)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.pfEmployee)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.esiEmployee)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.professionalTax)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.otherDeduction)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums text-[#0F8B8D]">
                    {formatIndianNumber(payroll.totals.netPay)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.pfEmployer)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.esiEmployer)}
                  </td>
                  <td className="px-2 py-2.5 text-right tabular-nums">
                    {formatIndianNumber(payroll.totals.employerCost)}
                  </td>
                  <td className="px-2 py-2.5" />
                </tr>
              ) : null
            }
          />
        </Card>

        {/* Statutory Summary & Interactive Compliance Explainers */}
        {!isEmployeeRole && (
          <div className={state.id === 'comp_nexacore' ? 'grid grid-cols-2 gap-5' : 'grid grid-cols-1 gap-5'}>
            <Card
              title="Statutory Remittance Summary"
              subtitle="Statutory challan due date: 15th of the following month"
              action={
                <Badge tone="navy" dot>
                  Due 15th Next Month
                </Badge>
              }
            >
            <div className="space-y-4 text-sm">
              {remittanceItems.map((item) => {
                const sharePct = Math.min(
                  100,
                  Math.max(2, (item.amount / employerCostTotal) * 100)
                );
                return (
                  <div
                    key={item.label}
                    className="rounded-xl border border-slate-200/70 bg-slate-50/50 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-slate-900">{item.label}</div>
                        <div className="text-xs text-slate-500">{item.sub}</div>
                      </div>
                      <span className="font-bold text-slate-900 tabular-nums text-base">
                        {formatCurrency(item.amount)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${item.barColor}`}
                        style={{ width: `${sharePct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between rounded-xl bg-gradient-to-r from-[#1F3A5F] to-[#19466B] text-white px-4 py-3">
                <div>
                  <div className="text-xs text-slate-300 uppercase tracking-wider font-medium">
                    Total Employer Cost (CTC Outlay)
                  </div>
                  <div className="text-[11px] text-teal-200">
                    Earned Gross + Employer PF + Employer ESI
                  </div>
                </div>
                <span className="text-lg font-bold tabular-nums">
                  {formatCurrency(payroll.totals.employerCost)}
                </span>
              </div>
            </div>
            </Card>

            {state.id === 'comp_nexacore' && (
              <Card
                title="Why ESI & PF Behave This Way"
                subtitle="Click any employee pill to inspect the exact calculation on their payslip"
              >
            <div className="space-y-3.5 text-xs text-slate-700 leading-relaxed">
              <div className="rounded-xl bg-teal-50/60 border border-teal-200/80 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="rounded-lg bg-teal-100 p-1.5 text-[#0F8B8D] shrink-0">
                    <Info className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        Why ESI is Rs 0 above {formatCurrency(state.settings.esiGrossCeiling)}
                      </span>
                      <span className="font-mono text-[10px] font-semibold bg-white text-[#0F8B8D] px-2 py-0.5 rounded-md border border-teal-200">
                        Full Gross ≤ {formatCurrency(state.settings.esiGrossCeiling)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-700">
                      ESI eligibility is checked on <strong>full-month gross salary</strong>, not
                      prorated earned gross. Ananya (28,000), Meera (24,000), and Arjun (1,00,000)
                      exceed {formatCurrency(state.settings.esiGrossCeiling)}, so their ESI is Rs 0—even
                      though Meera&apos;s 22-day earned gross is Rs 17,600. Only Karthik (19,500) and
                      Sneha (20,500) fall under the ESI ceiling.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-9">
                  <button
                    type="button"
                    onClick={() => setPayslipEmpId('EMP004')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-teal-200 px-2.5 py-1 text-[11px] font-semibold text-[#1F3A5F] hover:border-[#0F8B8D] hover:text-[#0F8B8D] transition-colors cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    Inspect Meera (EMP004)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayslipEmpId('EMP008')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-teal-200 px-2.5 py-1 text-[11px] font-semibold text-[#1F3A5F] hover:border-[#0F8B8D] hover:text-[#0F8B8D] transition-colors cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    Inspect Karthik (EMP008)
                  </button>
                </div>
              </div>

              <div className="rounded-xl bg-slate-50/90 border border-slate-200/90 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="rounded-lg bg-slate-200/80 p-1.5 text-[#1F3A5F] shrink-0">
                    <Info className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900 text-sm">
                        Why PF is capped at{' '}
                        {formatCurrency(
                          Math.round(
                            state.settings.pfEmployeeRate * state.settings.pfWageCeiling
                          )
                        )}{' '}
                        for Arjun (EMP005)
                      </span>
                      <span className="font-mono text-[10px] font-semibold bg-white text-[#1F3A5F] px-2 py-0.5 rounded-md border border-slate-200">
                        {(state.settings.pfEmployeeRate * 100).toFixed(0)}% × MIN(Basic,{' '}
                        {formatCurrency(state.settings.pfWageCeiling)})
                      </span>
                    </div>
                    <p className="mt-1.5 text-slate-700">
                      Arjun&apos;s Basic salary is Rs 50,000, which exceeds the statutory PF wage
                      ceiling of {formatCurrency(state.settings.pfWageCeiling)} configured in
                      Settings. PF is calculated as {(state.settings.pfEmployeeRate * 100).toFixed(0)}%
                      × MIN(Earned Basic, {formatCurrency(state.settings.pfWageCeiling)}) ={' '}
                      {formatCurrency(
                        Math.round(
                          state.settings.pfEmployeeRate * state.settings.pfWageCeiling
                        )
                      )}.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pl-9">
                  <button
                    type="button"
                    onClick={() => setPayslipEmpId('EMP005')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#1F3A5F] hover:border-[#0F8B8D] hover:text-[#0F8B8D] transition-colors cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    Inspect Arjun (EMP005)
                  </button>
                </div>
              </div>
            </div>
            </Card>
            )}
          </div>
        )}
      </div>

      {/* Edit Salary Structure Drawer */}
      <Drawer
        open={!!editEmpId && !!salaryForm}
        onClose={() => setEditEmpId(null)}
        title={
          editedEmp
            ? `Edit Salary Structure — ${editedEmp.name} (${editedEmp.id})`
            : 'Edit Salary'
        }
        subtitle="Values are monthly full-month components in Rs. Changes log to Audit Log."
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditEmpId(null)}>
              Cancel
            </Button>
            <Button type="submit" form="salary-form">
              Save Salary Structure
            </Button>
          </>
        }
      >
        {salaryForm && (
          <form id="salary-form" onSubmit={handleSaveSalary} className="space-y-4">
            {salaryError && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                {salaryError}
              </div>
            )}

            {[
              ['basic', 'Basic Salary (Rs)'],
              ['hra', 'House Rent Allowance / HRA (Rs)'],
              ['conveyance', 'Conveyance Allowance (Rs)'],
              ['special', 'Special Allowance (Rs)'],
              ['otherDeduction', 'Other Deductions (e.g. Advance Recovery, Rs)'],
            ].map(([field, label]) => (
              <div key={field}>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {label}
                </label>
                <input
                  type="number"
                  min="0"
                  value={salaryForm[field]}
                  onChange={(e) =>
                    setSalaryForm({ ...salaryForm, [field]: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                />
              </div>
            ))}

            {liveSalaryPreview && (
              <div className="rounded-2xl bg-slate-50/90 border border-slate-200 p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-600">Preview Full-Month Gross</span>
                  <span className="text-base font-bold text-[#1F3A5F] tabular-nums">
                    {formatCurrency(liveSalaryPreview.fullGross)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200">
                  <div>
                    <div className="text-slate-500">Paid Days</div>
                    <div className="font-semibold text-slate-900 tabular-nums">
                      {liveSalaryPreview.paidDays} / {state.settings.salaryDivisor}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Earned Gross</div>
                    <div className="font-semibold text-slate-900 tabular-nums">
                      {formatCurrency(liveSalaryPreview.earnedGross)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500">Est. Net Pay</div>
                    <div className="font-bold text-[#0F8B8D] tabular-nums">
                      {formatCurrency(liveSalaryPreview.netPay)}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </form>
        )}
      </Drawer>

      {/* Printable Payslip Modal */}
      <Modal
        open={!!payslipData}
        onClose={() => setPayslipEmpId(null)}
        title={payslipData ? `Payslip — ${payslipData.emp.name} (${payslipData.emp.id})` : ''}
        subtitle="November 2026 Salary Statement"
        maxWidthClass="max-w-3xl"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPayslipEmpId(null)}>
              Close
            </Button>
            <Button onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Print / PDF
            </Button>
          </>
        }
      >
        {payslipData && (
          <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white text-sm shadow-xs print:border-slate-400 print:shadow-none">
            {/* Company Header */}
            <div className="bg-gradient-to-r from-[#1F3A5F] to-[#174263] text-white px-6 py-4 flex items-start justify-between print:bg-[#1F3A5F]">
              <div>
                <h3 className="text-lg font-bold tracking-tight">{state.company}</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Bengaluru, Karnataka · PeopleDesk HRMS
                </p>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold tracking-wide">
                  PAYSLIP — NOVEMBER 2026
                </div>
                <div className="text-xs text-teal-200 mt-0.5">
                  Payroll Status: {state.payrollStatus}
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Employee Details */}
              <div className="grid grid-cols-3 gap-3 bg-slate-50/90 border border-slate-200/80 rounded-xl p-4 text-xs">
                <div>
                  <span className="text-slate-500">Employee Name:</span>{' '}
                  <strong className="text-slate-900">{payslipData.emp.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Employee ID:</span>{' '}
                  <strong className="font-mono text-[#1F3A5F]">{payslipData.emp.id}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Department:</span>{' '}
                  <strong className="text-slate-900">{payslipData.emp.department}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Designation:</span>{' '}
                  <strong className="text-slate-900">{payslipData.emp.designation}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Joining Date:</span>{' '}
                  <strong className="text-slate-900">
                    {formatDate(payslipData.emp.joiningDate)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Paid Days:</span>{' '}
                  <strong className="text-slate-900">
                    {payslipData.row.paidDays} / {state.settings.salaryDivisor}
                  </strong>{' '}
                  <span className="text-slate-400">
                    (Unpaid: {payslipData.row.unpaidDays})
                  </span>
                </div>
              </div>

              {/* Earnings vs Deductions */}
              <div className="grid grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50/90 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    Earnings (Earned)
                  </div>
                  <div className="p-4 space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Basic Salary</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.earnedBasic)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">House Rent Allowance (HRA)</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.earnedHra)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Conveyance Allowance</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.earnedConveyance)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Special Allowance</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.earnedSpecial)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2.5 border-t border-slate-200 font-bold text-slate-900">
                      <span>Total Earned Gross</span>
                      <span className="tabular-nums">
                        {formatCurrency(payslipData.row.earnedGross)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-50/90 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 border-b border-slate-200">
                    Deductions
                  </div>
                  <div className="p-4 space-y-2.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Provident Fund (Employee 12%)</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.pfEmployee)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">ESI (Employee 0.75%)</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.esiEmployee)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Professional Tax (PT)</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.professionalTax)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Other Deductions</span>
                      <span className="tabular-nums font-semibold text-slate-900">
                        {formatCurrency(payslipData.row.otherDeduction)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2.5 border-t border-slate-200 font-bold text-slate-900">
                      <span>Total Deductions</span>
                      <span className="tabular-nums">
                        {formatCurrency(payslipData.row.totalDeductions)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Pay Highlight */}
              <div className="rounded-xl bg-gradient-to-r from-[#1F3A5F] to-[#0F8B8D] text-white p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-200 uppercase tracking-wider font-medium">
                    Net Pay Payable
                  </div>
                  <div className="text-xs text-teal-100 mt-1">
                    {numberToIndianWords(payslipData.row.netPay)}
                  </div>
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {formatCurrency(payslipData.row.netPay)}
                </div>
              </div>

              {/* Employer Contributions */}
              <div className="flex items-center justify-between text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-xl px-4 py-2.5">
                <span>
                  Employer PF: <strong>{formatCurrency(payslipData.row.pfEmployer)}</strong> ·
                  Employer ESI: <strong>{formatCurrency(payslipData.row.esiEmployer)}</strong>
                </span>
                <span>
                  Total CTC / Employer Cost:{' '}
                  <strong className="text-slate-900">
                    {formatCurrency(payslipData.row.employerCost)}
                  </strong>
                </span>
              </div>

              <div className="text-center text-[11px] text-slate-400 border-t border-slate-200 pt-3">
                This is a computer generated payslip and does not require a physical signature.
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm Payroll Status Change */}
      <ConfirmDialog
        open={!!confirmNextStatus}
        onClose={() => setConfirmNextStatus(null)}
        onConfirm={() =>
          dispatch({ type: 'SET_PAYROLL_STATUS', payload: confirmNextStatus })
        }
        title={
          confirmNextStatus === 'Processed'
            ? 'Process and lock November 2026 payroll?'
            : 'Mark November 2026 payroll as Paid?'
        }
        message={
          confirmNextStatus === 'Processed'
            ? 'Once payroll is marked Processed, the month is locked and salary structures cannot be edited. This action is logged.'
            : 'Confirm that bank disbursements and statutory challans are ready to mark this payroll cycle as Paid.'
        }
        confirmLabel={
          confirmNextStatus === 'Processed' ? 'Process & Lock' : 'Mark as Paid'
        }
        confirmVariant={confirmNextStatus === 'Processed' ? 'primary' : 'navy'}
      />
    </>
  );
}
