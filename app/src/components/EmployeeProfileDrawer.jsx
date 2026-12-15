import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Briefcase,
  Building2,
  CalendarCheck,
  CalendarOff,
  CheckCircle2,
  CreditCard,
  Edit2,
  Eye,
  EyeOff,
  FileCheck2,
  GitBranch,
  Lock,
  Mail,
  MapPin,
  Network,
  Phone,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { Badge, Button, Drawer, Tabs } from './ui/index.js';
import {
  formatCurrency,
  formatDate,
  formatPercent,
  maskBankAccount,
  maskEmail,
  maskMobile,
  maskPan,
  maskSalary,
} from '../lib/formatters.js';
import { summarizeAttendance } from '../lib/attendance.js';
import { calculateLeaveBalances } from '../lib/leave.js';
import { calculateEmployeePayroll } from '../lib/payroll.js';
import {
  getPendingReservedDays,
  isPayrollMonthLocked,
  wouldCreateManagerCycle,
} from '../lib/v2Rules.js';
import {
  getDepartmentAccent,
  getEmployeeDocumentsList,
} from '../lib/orgChart.js';

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

function statusTone(status) {
  if (status === 'Active') return 'green';
  if (status === 'Notice Period') return 'amber';
  return 'grey';
}

function attChipClass(code) {
  if (code === 'P') return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60';
  if (code === 'LP') return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60';
  if (code === 'CL' || code === 'SL' || code === 'EL' || code === 'COMP') {
    return 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/60';
  }
  if (code === 'A' || code === 'LOP') {
    return 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60';
  }
  if (code === 'WO') return 'bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700';
  return 'bg-white text-slate-400 border-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800';
}

function leaveTone(status) {
  if (status === 'Approved') return 'green';
  if (status === 'Rejected' || status === 'Cancelled') return 'red';
  return 'amber';
}

const PROFILE_TABS = [
  { id: 'personal', label: 'Personal' },
  { id: 'job', label: 'Job' },
  { id: 'salary', label: 'Salary' },
  { id: 'documents', label: 'Documents' },
  { id: 'attendance', label: 'Attendance' },
  { id: 'leave', label: 'Leave' },
];

export function EmployeeProfileDrawer({
  employee,
  state,
  session,
  revealedMap,
  onReveal,
  onSelectEmployee,
  onEditEmployee,
  onReassignManager,
  onVerifyTrackedDoc,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('personal');
  const [pendingMgrId, setPendingMgrId] = useState('');

  useEffect(() => {
    setActiveTab('personal');
    setPendingMgrId('');
  }, [employee?.id]);

  const isHrAdmin = session?.role === 'hr_admin';
  const monthLocked = isPayrollMonthLocked(state.payrollRuns, state.month);

  const profileData = useMemo(() => {
    if (!employee) return null;
    const rawAtt = state.attendance?.[employee.id] || [];
    const att = summarizeAttendance(rawAtt, state.settings);
    const leaveBal = calculateLeaveBalances(
      employee.id,
      state.leaves,
      state.leaveUsedTillOct,
      state.settings
    );
    const salaryStruct = state.salaryStructures?.[employee.id] || null;
    const payroll = salaryStruct
      ? calculateEmployeePayroll(employee.id, salaryStruct, att, state.settings)
      : null;

    const reportingManager = employee.managerId
      ? state.employees.find((e) => e.id === employee.managerId) || null
      : null;
    const directReports = state.employees.filter(
      (e) => e.managerId === employee.id && e.status !== 'Exited'
    );
    const shift =
      (state.shifts || []).find((s) => s.id === employee.shiftId) || state.shifts?.[0] || null;

    const docs = getEmployeeDocumentsList(employee, state.onboardings, state.onboarding);
    const empLeaves = (state.leaves || []).filter((l) => l.empId === employee.id);

    const eligibleManagers = state.employees.filter(
      (candidate) =>
        candidate.id !== employee.id &&
        candidate.status !== 'Exited' &&
        !wouldCreateManagerCycle(state.employees, employee.id, candidate.id)
    );

    return {
      rawAtt,
      att,
      leaveBal,
      salaryStruct,
      payroll,
      reportingManager,
      directReports,
      shift,
      docs,
      empLeaves,
      eligibleManagers,
    };
  }, [employee, state]);

  if (!employee || !profileData) {
    return <Drawer open={false} onClose={onClose} title="" />;
  }

  const deptAccent = getDepartmentAccent(employee.department);
  const contactRevealed = Boolean(revealedMap[`${employee.id}:contact`]);
  const mobileRevealed = Boolean(revealedMap[`${employee.id}:mobile`]) || contactRevealed;
  const emailRevealed = Boolean(revealedMap[`${employee.id}:email`]) || contactRevealed;
  const salaryRevealed = Boolean(revealedMap[`${employee.id}:salary`]);

  const handleManagerChange = (newMgrId) => {
    setPendingMgrId(newMgrId);
    onReassignManager?.(employee.id, newMgrId || null);
  };

  return (
    <Drawer
      open={!!employee}
      onClose={onClose}
      widthClass="max-w-2xl"
      title={`${employee.name} (${employee.id})`}
      subtitle={`${employee.designation} · ${employee.department} · ${state.month}`}
      footer={
        <>
          <Link to={`/org-chart?emp=${employee.id}`} onClick={onClose}>
            <Button variant="secondary" size="sm">
              <Network className="h-3.5 w-3.5" />
              View in Org Chart
            </Button>
          </Link>
          {isHrAdmin && onEditEmployee && (
            <Button
              variant="secondary"
              size="sm"
              onClick={(e) => {
                onClose();
                onEditEmployee(employee, e);
              }}
            >
              <Edit2 className="h-3.5 w-3.5" />
              Edit Employee
            </Button>
          )}
          <Button size="sm" onClick={onClose}>
            Close
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Profile Header Card */}
        <div className="flex items-center justify-between rounded-2xl bg-gradient-to-r from-[#172C48] via-[#1F3A5F] to-[#0E7476] p-4 text-white shadow-sm">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="h-12 w-12 rounded-2xl flex items-center justify-center text-base font-bold ring-1 ring-white/25 shadow-sm shrink-0"
              style={{ backgroundColor: deptAccent }}
            >
              {getInitials(employee.name)}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-base truncate">{employee.name}</div>
              <div className="text-xs text-teal-100 truncate">
                {employee.designation} · {employee.department}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-3">
                <span className="font-mono">{employee.id}</span>
                <span>•</span>
                <span>Joined {formatDate(employee.joiningDate)}</span>
              </div>
            </div>
          </div>
          <Badge tone={statusTone(employee.status)} dot>
            {employee.status}
          </Badge>
        </div>

        {/* 6-Tab Switcher */}
        <Tabs tabs={PROFILE_TABS} activeTab={activeTab} onChange={setActiveTab} />

        {/* TAB 1: PERSONAL */}
        {activeTab === 'personal' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 text-sm">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Full Name</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  {employee.name}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Birthday</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {employee.birthday ? formatDate(employee.birthday) : 'Not recorded'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Work Location</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {employee.location}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Employment Type</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {employee.employmentType}
                </div>
              </div>
            </div>

            {employee.lastWorkingDay && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-xs text-amber-800 dark:text-amber-200">
                <span className="font-semibold">Last Working Day:</span> {formatDate(employee.lastWorkingDay)}
              </div>
            )}

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" />
                  Contact Details (Masked by default · Audited)
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => onReveal?.(employee.id, 'contact')}
                >
                  {contactRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {contactRevealed ? 'Hide Contact' : 'Reveal Contact'}
                </Button>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Phone className="h-3 w-3" /> Mobile
                  </div>
                  <div className="font-mono text-sm font-semibold text-slate-900 dark:text-white mt-1">
                    {mobileRevealed ? employee.mobile : maskMobile(employee.mobile)}
                  </div>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Mail className="h-3 w-3" /> Work Email
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white mt-1 truncate">
                    {emailRevealed ? employee.email : maskEmail(employee.email)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: JOB */}
        {activeTab === 'job' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 text-sm">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Designation</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5 text-slate-400" />
                  {employee.designation}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Department</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  {employee.department}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Joining Date</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {formatDate(employee.joiningDate)}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">Assigned Shift</div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {profileData.shift
                    ? `${profileData.shift.name} (${profileData.shift.start}–${profileData.shift.end})`
                    : 'General Shift'}
                </div>
              </div>
            </div>

            {/* Reporting Manager & Circular-Safe Reassignment */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <GitBranch className="h-3.5 w-3.5 text-[#0F8B8D]" />
                  Reporting Line & Direct Reports
                </div>
                <Badge tone="navy">Level {employee.level || 4}</Badge>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 border border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Reports To</div>
                  {profileData.reportingManager ? (
                    <button
                      type="button"
                      onClick={() => onSelectEmployee?.(profileData.reportingManager.id)}
                      className="text-sm font-semibold text-[#0F8B8D] hover:underline mt-0.5 cursor-pointer"
                    >
                      {profileData.reportingManager.name} ({profileData.reportingManager.id}) ·{' '}
                      {profileData.reportingManager.designation}
                    </button>
                  ) : (
                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-200 mt-0.5">
                      Top Executive (No Manager)
                    </div>
                  )}
                </div>
              </div>

              {isHrAdmin && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Reassign Reporting Manager (circular loops automatically blocked)
                  </label>
                  <select
                    value={pendingMgrId || employee.managerId || ''}
                    onChange={(e) => handleManagerChange(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                  >
                    <option value="">None (Top-Level Executive)</option>
                    {profileData.eligibleManagers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.id}) — {m.designation}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5" />
                  Direct Reports ({profileData.directReports.length})
                </div>
                {profileData.directReports.length === 0 ? (
                  <p className="text-xs text-slate-400">Individual contributor — no direct reports.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {profileData.directReports.map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => onSelectEmployee?.(rep.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-[#0F8B8D] hover:text-[#0F8B8D] transition-colors cursor-pointer"
                      >
                        <span className="font-mono text-[10px] text-slate-400">{rep.id}</span>
                        <span>{rep.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SALARY */}
        {activeTab === 'salary' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" />
                Compensation & Bank Details ({state.month})
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => onReveal?.(employee.id, 'salary')}
              >
                {salaryRevealed ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {salaryRevealed ? 'Hide Salary & Bank' : 'Reveal Salary & Bank'}
              </Button>
            </div>

            {monthLocked && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
                Payroll for {state.month} is locked — structure snapshot preserved.
              </div>
            )}

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 text-xs">
              <div>
                <div className="text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  <CreditCard className="h-3 w-3" /> Bank Account
                </div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                  {salaryRevealed
                    ? `${employee.bankName || 'HDFC'} · ${employee.bankAccount || '4101'}`
                    : maskBankAccount(employee.bankAccount)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">PAN</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                  {salaryRevealed ? employee.pan || '-' : maskPan(employee.pan)}
                </div>
              </div>
              <div>
                <div className="text-slate-500 dark:text-slate-400">EPF UAN</div>
                <div className="font-mono font-semibold text-slate-900 dark:text-white mt-1">
                  {salaryRevealed ? employee.uan || '-' : '1009xxxxxxxx'}
                </div>
              </div>
            </div>

            {profileData.payroll ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Basic / HRA</span>
                  <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                    {salaryRevealed
                      ? `${formatCurrency(profileData.salaryStruct.basic)} / ${formatCurrency(
                          profileData.salaryStruct.hra
                        )}`
                      : maskSalary()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Conveyance + Special</span>
                  <span className="font-medium text-slate-900 dark:text-white tabular-nums">
                    {salaryRevealed
                      ? formatCurrency(
                          Number(profileData.salaryStruct.conveyance || 0) +
                            Number(profileData.salaryStruct.special || 0)
                        )
                      : maskSalary()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    Earned Gross ({profileData.payroll.paidDays} paid days)
                  </span>
                  <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
                    {salaryRevealed ? formatCurrency(profileData.payroll.earnedGross) : maskSalary()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">PF + ESI + PT Deductions</span>
                  <span className="font-medium text-red-600 dark:text-red-400 tabular-nums">
                    {salaryRevealed ? `-${formatCurrency(profileData.payroll.totalDeductions)}` : maskSalary()}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    Net Pay ({state.payrollStatus})
                  </span>
                  <span className="font-bold text-[#0F8B8D] dark:text-teal-300 tabular-nums">
                    {salaryRevealed ? formatCurrency(profileData.payroll.netPay) : maskSalary()}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500">
                No salary structure assigned yet.
              </div>
            )}
          </div>
        )}

        {/* TAB 4: DOCUMENTS */}
        {activeTab === 'documents' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <FileCheck2 className="h-3.5 w-3.5 text-[#0F8B8D]" />
                KYC & Employment Documents
              </div>
              <Badge tone="teal">
                {profileData.docs.filter((d) => d.status === 'Verified').length} / {profileData.docs.length} verified
              </Badge>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              {profileData.docs.map((doc, idx) => (
                <div key={doc.item} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {doc.item}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {doc.category} · Owner: {doc.owner || 'HR Admin'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone={doc.status === 'Verified' ? 'green' : doc.status === 'Received' ? 'teal' : 'amber'}>
                      {doc.status}
                    </Badge>
                    {isHrAdmin && doc.tracked && doc.status !== 'Verified' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => onVerifyTrackedDoc?.(employee.id, idx, 'Verified')}
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        Verify
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: ATTENDANCE */}
        {activeTab === 'attendance' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <CalendarCheck className="h-3.5 w-3.5 text-[#0F8B8D]" />
                Monthly Attendance ({state.month})
              </div>
              <Badge tone={profileData.att.belowTarget ? 'red' : 'green'}>
                {formatPercent(profileData.att.attendancePct)}
              </Badge>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] text-slate-500">Working Days</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {profileData.att.workingDays}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] text-slate-500">Present / Late</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                  {profileData.att.present} / {profileData.att.late}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] text-slate-500">Leave Days</div>
                <div className="text-lg font-bold text-[#0F8B8D] tabular-nums mt-0.5">
                  {profileData.att.leave ?? 0}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
                <div className="text-[11px] text-slate-500">Absent</div>
                <div className="text-lg font-bold text-red-600 dark:text-red-400 tabular-nums mt-0.5">
                  {profileData.att.absent}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="text-xs font-medium text-slate-600 dark:text-slate-400 mb-3">
                Daily Register Heatmap
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {profileData.rawAtt.map((code, idx) => (
                  <div
                    key={idx}
                    className={`rounded-lg border px-1.5 py-1 text-center text-[11px] font-semibold ${attChipClass(
                      code
                    )}`}
                    title={`Day ${idx + 1}: ${code || 'Scheduled'}`}
                  >
                    <div className="text-[9px] opacity-65">{idx + 1}</div>
                    <div>{code || '—'}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: LEAVE */}
        {activeTab === 'leave' && (
          <div className="space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <CalendarOff className="h-3.5 w-3.5 text-[#0F8B8D]" />
              Leave Entitlements & Pending Reservations
            </div>

            <div className="grid grid-cols-3 gap-3">
              {['CL', 'SL', 'EL'].map((type) => {
                const pendingRes = getPendingReservedDays(employee.id, type, state.leaves);
                const netAvailable = Math.max(0, profileData.leaveBal.balance[type] - pendingRes);
                const approvedUsed =
                  (profileData.leaveBal.priorUsed?.[type] ?? 0) +
                  (profileData.leaveBal.novUsed?.[type] ?? 0);
                return (
                  <div
                    key={type}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                        {type} Available
                      </span>
                      <Badge tone="teal">{netAvailable}d</Badge>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 space-y-0.5">
                      <div>Entitlement: {profileData.leaveBal.entitlement[type]}d</div>
                      <div>Approved used: {approvedUsed}d</div>
                      <div>Pending reserved: {pendingRes}d</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Leave Applications ({profileData.empLeaves.length})
              </div>
              {profileData.empLeaves.length === 0 ? (
                <div className="p-4 text-xs text-slate-500">No leave requests recorded.</div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {profileData.empLeaves.map((lv) => (
                    <div key={lv.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Badge tone="navy">{lv.type}</Badge>
                          <span>
                            {formatDate(lv.from)} to {formatDate(lv.to)} ({lv.days}d)
                          </span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {lv.reason}
                        </div>
                      </div>
                      <Badge tone={leaveTone(lv.status)}>
                        {lv.status.replace('_', ' ')}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
