import React, { useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import {
  AlertCircle,
  CalendarDays,
  CalendarOff,
  Check,
  CheckCircle2,
  Lock,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import {
  Badge,
  Button,
  Card,
  Modal,
  StatCard,
  Table,
  Tabs,
} from '../components/ui/index.js';
import {
  LEAVE_TYPES,
  LEAVE_TYPE_NAMES,
  countLeaveDays,
  generateNextLeaveId,
  summarizeLeavesByEmployee,
  summarizeLeavesByType,
} from '../lib/leave.js';
import {
  ALL_LEAVE_TYPES,
  ALL_LEAVE_TYPE_NAMES,
  canApproveRequest,
  findTeammatesOnLeave,
  getMonthsTouchedByRange,
  getPendingReservedDays,
  getTeamSubtreeIds,
  isPayrollMonthLocked,
  validateLeaveRequestV2,
} from '../lib/v2Rules.js';
import {
  LEAVE_CALENDAR_COLORS,
  buildLeaveCalendarEvents,
  formatMonthTitle,
} from '../lib/attendanceCalendar.js';
import { formatDate } from '../lib/formatters.js';

function leaveStatusTone(status) {
  if (status === 'Approved') return 'green';
  if (status === 'Rejected' || status === 'Cancelled') return 'red';
  if (status === 'Pending_HR') return 'teal';
  return 'amber';
}

function leaveStatusLabel(status) {
  if (status === 'Pending_Manager') return 'Awaiting Manager';
  if (status === 'Pending_HR') return 'Awaiting HR Final';
  return status;
}

function leaveTypeTone(type) {
  if (type === 'CL') return 'teal';
  if (type === 'SL') return 'amber';
  if (type === 'LOP') return 'red';
  return 'navy';
}

function BalanceBar({ balance, total, colorClass }) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (balance / total) * 100)) : 0;
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="w-14 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="font-semibold tabular-nums min-w-[18px] text-right">{balance}</span>
    </div>
  );
}

export function LeavePage() {
  const { session, company, state, dispatch, showToast } = useHrms();
  const [activeTab, setActiveTab] = useState('calendar');
  const [calScope, setCalScope] = useState(session?.role === 'employee' ? 'team' : 'company');
  const [statusFilter, setStatusFilter] = useState('All');

  const [applyOpen, setApplyOpen] = useState(false);
  const [form, setForm] = useState({
    empId: session?.empId || state.employees[0]?.id || 'EMP001',
    type: 'CL',
    from: '2026-12-22',
    to: '2026-12-22',
    isHalfDay: false,
    reason: '',
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);

  const [eventModalId, setEventModalId] = useState(null);
  const [holidayModalOpen, setHolidayModalOpen] = useState(false);
  const [holidayForm, setHolidayForm] = useState({
    date: '2026-12-31',
    name: '',
    location: 'All Locations',
    type: 'Festival',
  });
  const [banner, setBanner] = useState('');

  const isHrAdmin = session?.role === 'hr_admin';
  const isEmployee = session?.role === 'employee';
  const monthLocked = isPayrollMonthLocked(state.payrollRuns, state.month);

  const managerSubtree = useMemo(
    () => (session?.empId ? getTeamSubtreeIds(state.employees, session.empId) : []),
    [state.employees, session?.empId]
  );

  const scopedEmpIds = useMemo(() => {
    if (isEmployee) return new Set([session.empId]);
    if (session?.role === 'manager') {
      return new Set([session.empId, ...managerSubtree]);
    }
    return null;
  }, [isEmployee, session?.role, session?.empId, managerSubtree]);

  const scopedEmployees = useMemo(
    () => (scopedEmpIds ? state.employees.filter((e) => scopedEmpIds.has(e.id)) : state.employees),
    [state.employees, scopedEmpIds]
  );

  const scopedLeaves = useMemo(
    () => (scopedEmpIds ? state.leaves.filter((l) => scopedEmpIds.has(l.empId)) : state.leaves),
    [state.leaves, scopedEmpIds]
  );

  const empNameMap = useMemo(() => {
    const map = {};
    for (const emp of state.employees) map[emp.id] = emp;
    return map;
  }, [state.employees]);

  const leaveByType = useMemo(() => summarizeLeavesByType(scopedLeaves), [scopedLeaves]);

  const employeeSummaries = useMemo(
    () =>
      summarizeLeavesByEmployee(
        scopedEmployees,
        state.leaves,
        state.leaveUsedTillOct,
        state.settings
      ),
    [scopedEmployees, state.leaves, state.leaveUsedTillOct, state.settings]
  );

  const pendingLeavesCount = useMemo(
    () =>
      scopedLeaves.filter(
        (l) =>
          l.status === 'Pending' ||
          l.status === 'Pending_Manager' ||
          l.status === 'Pending_HR'
      ).length,
    [scopedLeaves]
  );

  const filteredRequests = useMemo(() => {
    return scopedLeaves.filter((req) => {
      if (statusFilter === 'All') return true;
      if (statusFilter === 'Pending') {
        return (
          req.status === 'Pending' ||
          req.status === 'Pending_Manager' ||
          req.status === 'Pending_HR'
        );
      }
      return req.status === statusFilter;
    });
  }, [scopedLeaves, statusFilter]);

  const calendarEvents = useMemo(
    () =>
      buildLeaveCalendarEvents({
        leaves: state.leaves,
        holidays: company.holidays || [],
        employees: state.employees,
        scope: calScope,
        viewerEmpId: session?.empId,
        managerSubtreeIds: managerSubtree,
        viewerRole: session?.role,
      }),
    [state.leaves, company.holidays, state.employees, calScope, session?.empId, managerSubtree, session?.role]
  );

  const eventModalReq = useMemo(
    () => (eventModalId ? state.leaves.find((l) => l.id === eventModalId) || null : null),
    [eventModalId, state.leaves]
  );

  const liveValidation = useMemo(
    () =>
      validateLeaveRequestV2(form, {
        leaves: state.leaves,
        leaveUsedTillOct: state.leaveUsedTillOct,
        settings: state.settings,
        holidays: company.holidays || [],
        payrollRuns: state.payrollRuns,
      }),
    [form, state.leaves, state.leaveUsedTillOct, state.settings, company.holidays, state.payrollRuns]
  );

  const teammatesAway = useMemo(
    () =>
      form.empId && form.from && form.to
        ? findTeammatesOnLeave(form.empId, form.from, form.to, state.employees, state.leaves)
        : [],
    [form.empId, form.from, form.to, state.employees, state.leaves]
  );

  const openApplyModal = (prefillDate = null) => {
    const startIso = prefillDate || (state.month === '2026-11' ? '2026-11-26' : `${state.month}-22`);
    setForm({
      empId: session?.empId || scopedEmployees[0]?.id || 'EMP001',
      type: 'CL',
      from: startIso,
      to: startIso,
      isHalfDay: false,
      reason: '',
    });
    setSubmitAttempted(false);
    setApplyOpen(true);
  };

  const handleApplySubmit = (e) => {
    e.preventDefault();
    setSubmitAttempted(true);
    if (!liveValidation.valid) return;

    const newReq = {
      id: generateNextLeaveId(state.leaves),
      empId: form.empId,
      type: form.type,
      from: form.from,
      to: form.isHalfDay ? form.from : form.to,
      isHalfDay: form.isHalfDay,
      days: liveValidation.days,
      status: 'Pending_Manager',
      reason: form.reason.trim(),
      managerApprovedBy: null,
    };

    dispatch({ type: 'ADD_LEAVE', payload: newReq });
    setApplyOpen(false);
    setBanner(
      `Submitted ${newReq.id} (${newReq.type} · ${newReq.days}d) for ${empNameMap[newReq.empId]?.name || newReq.empId} — balance reserved while pending.`
    );
    showToast(`Leave ${newReq.id} submitted (${newReq.days}d reserved).`, 'success');
  };

  const handleAddHoliday = (e) => {
    e.preventDefault();
    if (!holidayForm.date || !holidayForm.name.trim()) return;
    dispatch({
      type: 'ADD_HOLIDAY',
      payload: {
        id: `HOL-${Date.now().toString().slice(-4)}`,
        date: holidayForm.date,
        name: holidayForm.name.trim(),
        location: holidayForm.location.trim() || 'All Locations',
        type: holidayForm.type,
      },
    });
    showToast(`Added holiday: ${holidayForm.name.trim()}.`, 'success');
    setHolidayModalOpen(false);
    setHolidayForm({ date: '2026-12-31', name: '', location: 'All Locations', type: 'Festival' });
  };

  const renderRequestActions = (row) => {
    const isPending =
      row.status === 'Pending' ||
      row.status === 'Pending_Manager' ||
      row.status === 'Pending_HR';
    const touched = getMonthsTouchedByRange(row.from, row.to);
    const touchesLocked = touched.some((m) => isPayrollMonthLocked(state.payrollRuns, m));

    const canApprove =
      isPending &&
      !isEmployee &&
      !touchesLocked &&
      canApproveRequest(session?.empId, row.empId) &&
      (isHrAdmin || (session?.role === 'manager' && row.status === 'Pending_Manager'));

    const canCancel =
      !touchesLocked &&
      row.status !== 'Rejected' &&
      row.status !== 'Cancelled' &&
      (row.empId === session?.empId || isHrAdmin) &&
      (isPending || row.from >= '2026-12-14');

    if (touchesLocked) {
      return <Badge tone="grey">Cycle Locked</Badge>;
    }

    return (
      <div className="flex items-center justify-end gap-1.5">
        {canApprove && (
          <>
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                dispatch({
                  type: 'RESOLVE_LEAVE',
                  payload: { id: row.id, status: 'Approved' },
                })
              }
            >
              <Check className="h-3.5 w-3.5" />
              {session?.role === 'manager' && row.status === 'Pending_Manager'
                ? 'Approve → HR'
                : 'Approve'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                dispatch({
                  type: 'RESOLVE_LEAVE',
                  payload: { id: row.id, status: 'Rejected' },
                })
              }
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </Button>
          </>
        )}

        {canCancel && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => dispatch({ type: 'CANCEL_LEAVE', payload: { id: row.id } })}
          >
            Cancel
          </Button>
        )}

        {!canApprove && !canCancel && (
          <span className="text-xs text-slate-400">
            {isPending
              ? row.empId === session?.empId
                ? 'Self-approval blocked'
                : row.status === 'Pending_HR'
                ? 'Awaiting HR'
                : 'Awaiting Manager'
              : 'Closed'}
          </span>
        )}
      </div>
    );
  };

  const requestColumns = [
    {
      key: 'id',
      label: 'Req ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] dark:text-teal-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
          {row.id}
        </span>
      ),
    },
    {
      key: 'empId',
      label: 'Employee',
      render: (row) => {
        const emp = empNameMap[row.empId];
        return (
          <div>
            <div className="font-semibold text-slate-900 dark:text-white">
              {emp ? emp.name : row.empId}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {row.empId} {emp ? `· ${emp.department}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      key: 'type',
      label: 'Type',
      render: (row) => (
        <Badge tone={leaveTypeTone(row.type)} dot>
          {row.type} · {ALL_LEAVE_TYPE_NAMES[row.type] || row.type}
        </Badge>
      ),
    },
    {
      key: 'dates',
      label: 'Period',
      render: (row) => (
        <span className="whitespace-nowrap font-medium text-slate-800 dark:text-slate-200">
          {formatDate(row.from)}
          {row.from !== row.to ? ` → ${formatDate(row.to)}` : ''}
          {row.isHalfDay ? ' (0.5d)' : ''}
        </span>
      ),
    },
    {
      key: 'days',
      label: 'Days',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-slate-900 dark:text-white">
          {row.days ?? countLeaveDays(row.from, row.to)}
        </span>
      ),
    },
    { key: 'reason', label: 'Reason' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge tone={leaveStatusTone(row.status)} dot>
          {leaveStatusLabel(row.status)}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: renderRequestActions,
    },
  ];

  const balanceColumns = [
    {
      key: 'empId',
      label: 'Emp ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] dark:text-teal-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
          {row.empId}
        </span>
      ),
    },
    {
      key: 'name',
      label: 'Employee',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">{row.name}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'reserved',
      label: 'Pending Reserved',
      align: 'right',
      render: (row) => {
        const res =
          getPendingReservedDays(row.empId, 'CL', state.leaves) +
          getPendingReservedDays(row.empId, 'SL', state.leaves) +
          getPendingReservedDays(row.empId, 'EL', state.leaves);
        return res > 0 ? <Badge tone="amber">{res}d held</Badge> : <span className="text-slate-400">0</span>;
      },
    },
    {
      key: 'clBal',
      label: 'CL Avail',
      align: 'right',
      render: (row) => (
        <BalanceBar
          balance={Math.max(0, row.balance.CL - getPendingReservedDays(row.empId, 'CL', state.leaves))}
          total={row.entitlement.CL}
          colorClass="bg-[#0F8B8D]"
        />
      ),
    },
    {
      key: 'slBal',
      label: 'SL Avail',
      align: 'right',
      render: (row) => (
        <BalanceBar
          balance={Math.max(0, row.balance.SL - getPendingReservedDays(row.empId, 'SL', state.leaves))}
          total={row.entitlement.SL}
          colorClass="bg-amber-500"
        />
      ),
    },
    {
      key: 'elBal',
      label: 'EL Avail',
      align: 'right',
      render: (row) => (
        <BalanceBar
          balance={Math.max(0, row.balance.EL - getPendingReservedDays(row.empId, 'EL', state.leaves))}
          total={row.entitlement.EL}
          colorClass="bg-[#1F3A5F]"
        />
      ),
    },
  ];

  const typeSummaryRows = LEAVE_TYPES.map((type) => {
    const approvedRequests = state.leaves.filter(
      (l) => l.type === type && l.status === 'Approved'
    );
    return {
      type,
      name: LEAVE_TYPE_NAMES[type],
      entitlement: state.settings.leaveEntitlement[type],
      requestCount: approvedRequests.length,
      daysUsed: leaveByType[type],
    };
  });

  const empSummaryRows = employeeSummaries.filter(
    (e) => e.totalUsedNov > 0 || e.priorUsed.CL + e.priorUsed.SL + e.priorUsed.EL > 0
  );

  return (
    <div className="space-y-5">
      {banner && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/90 dark:bg-emerald-950/35 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-200 shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            {banner}
          </span>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {monthLocked && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Payroll for <strong>{formatMonthTitle(state.month)}</strong> is <strong>{state.payrollStatus}</strong> and locked. Applying, approving, or cancelling leaves in {state.month} is blocked.
          </span>
        </div>
      )}

      {/* Balance & Queue Cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Casual Leave (CL)"
          value={`${leaveByType.CL} days used`}
          subtext={`Annual entitlement: ${state.settings.leaveEntitlement.CL} days`}
          icon={CalendarOff}
          tone="teal"
        />
        <StatCard
          label="Sick Leave (SL)"
          value={`${leaveByType.SL} days used`}
          subtext={`Annual entitlement: ${state.settings.leaveEntitlement.SL} days`}
          icon={CalendarOff}
          tone="amber"
        />
        <StatCard
          label="Earned Leave (EL)"
          value={`${leaveByType.EL} days used`}
          subtext={`Annual entitlement: ${state.settings.leaveEntitlement.EL} days`}
          icon={CalendarOff}
          tone="navy"
        />
        <StatCard
          label="Pending Approvals"
          value={pendingLeavesCount}
          subtext={`${(company.holidays || []).length} company holidays · 2-step flow`}
          icon={CalendarDays}
          tone="green"
        />
      </div>

      {/* Tabs + Scope / Action Bar */}
      <Card bodyClassName="py-3 px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'calendar', label: 'Leave Calendar' },
              { id: 'requests', label: 'Requests', count: scopedLeaves.length },
              { id: 'balances', label: 'Balances', count: employeeSummaries.length },
              { id: 'holidays', label: 'Holidays', count: (company.holidays || []).length },
              { id: 'summary', label: 'Summary' },
            ]}
          />

          <div className="flex items-center gap-2.5">
            {activeTab === 'calendar' && (
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 border border-slate-200/70 dark:border-slate-700">
                {[
                  { id: 'self', label: 'My Leave' },
                  { id: 'team', label: 'My Team' },
                  { id: 'company', label: 'Company' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCalScope(opt.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                      calScope === opt.id
                        ? 'bg-white dark:bg-slate-900 text-[#1F3A5F] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'requests' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter leave requests by status"
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                <option value="All">All Statuses</option>
                <option value="Pending">All Pending</option>
                <option value="Pending_Manager">Awaiting Manager</option>
                <option value="Pending_HR">Awaiting HR</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            )}

            {activeTab === 'holidays' && isHrAdmin && (
              <Button variant="secondary" size="sm" onClick={() => setHolidayModalOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Holiday
              </Button>
            )}

            <Button size="sm" onClick={() => openApplyModal(null)}>
              <Plus className="h-3.5 w-3.5" />
              Apply Leave
            </Button>
          </div>
        </div>
      </Card>

      {/* TAB 1: FULLCALENDAR LEAVE VIEW */}
      {activeTab === 'calendar' && (
        <Card
          title="Leave & Holiday Calendar"
          subtitle="Month / Week / Day views · Click any date cell to apply leave, or click an event to inspect / approve / cancel."
          action={
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {Object.entries(LEAVE_CALENDAR_COLORS).map(([key, cfg]) => (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-0.5 font-medium text-slate-700 dark:text-slate-200"
                >
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: cfg.bg }} />
                  {key}
                </span>
              ))}
            </div>
          }
        >
          <div className="peopledesk-fc">
            <FullCalendar
              key={`${state.month}-${calScope}`}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              initialDate={`${state.month}-01`}
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek,timeGridDay',
              }}
              height="auto"
              selectable
              dateClick={(info) => openApplyModal(info.dateStr)}
              events={calendarEvents}
              eventClick={(info) => {
                const props = info.event.extendedProps;
                if (props?.kind === 'leave' && props.leave) {
                  setEventModalId(props.leave.id);
                }
              }}
            />
          </div>
        </Card>
      )}

      {/* TAB 2: REQUESTS */}
      {activeTab === 'requests' && (
        <Card
          title="Leave Requests (Two-Step Workflow)"
          subtitle="Flow: Employee -> Manager (Approve -> HR) -> HR Admin (Final Approve). Pending leave reserves balance."
        >
          <Table
            columns={requestColumns}
            data={filteredRequests}
            emptyMessage="No leave requests match this status."
          />
        </Card>
      )}

      {/* TAB 3: BALANCES */}
      {activeTab === 'balances' && (
        <Card
          title="Employee Leave Balances"
          subtitle="Net Available = Entitlement − Used till October − Approved Current − Pending Reserved."
        >
          <Table columns={balanceColumns} data={employeeSummaries} keyField="empId" />
        </Card>
      )}

      {/* TAB 4: HOLIDAYS */}
      {activeTab === 'holidays' && (
        <Card
          title="Company & Location Holiday Calendar"
          subtitle={`Configured Weekly Off: ${state.settings.weeklyOff || 'Sunday'} · Holidays are automatically excluded from leave day counts.`}
        >
          <Table
            keyField="id"
            columns={[
              {
                key: 'date',
                label: 'Date',
                render: (h) => (
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatDate(h.date)}
                  </span>
                ),
              },
              { key: 'name', label: 'Holiday Name' },
              {
                key: 'location',
                label: 'Location Scope',
                render: (h) => <Badge tone="teal">{h.location}</Badge>,
              },
              {
                key: 'type',
                label: 'Category',
                render: (h) => <Badge tone="navy">{h.type}</Badge>,
              },
              ...(isHrAdmin
                ? [
                    {
                      key: 'remove',
                      label: 'Manage',
                      align: 'right',
                      render: (h) => (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => dispatch({ type: 'DELETE_HOLIDAY', payload: h.id })}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      ),
                    },
                  ]
                : []),
            ]}
            data={company.holidays || []}
            emptyMessage="No company holidays configured."
          />
        </Card>
      )}

      {/* TAB 5: SUMMARY */}
      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 gap-5">
          <Card
            title="Leave Summary by Type"
            subtitle={`Approved leave consumption across ${formatMonthTitle(state.month)}`}
          >
            <Table
              keyField="type"
              columns={[
                {
                  key: 'type',
                  label: 'Code',
                  render: (r) => <Badge tone={leaveTypeTone(r.type)} dot>{r.type}</Badge>,
                },
                { key: 'name', label: 'Leave Type' },
                { key: 'entitlement', label: 'Annual Entitlement', align: 'right' },
                { key: 'requestCount', label: 'Approved Requests', align: 'right' },
                {
                  key: 'daysUsed',
                  label: 'Total Days Used',
                  align: 'right',
                  render: (r) => (
                    <span className="font-bold text-[#1F3A5F] dark:text-teal-300">
                      {r.daysUsed}
                    </span>
                  ),
                },
              ]}
              data={typeSummaryRows}
              footer={
                <tr>
                  <td className="px-4 py-3" colSpan={4}>
                    Total Approved Leave Days
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#0F8B8D] dark:text-teal-300">
                    {leaveByType.total}
                  </td>
                </tr>
              }
            />
          </Card>

          <Card
            title="Leave Activity by Employee"
            subtitle="Employees with prior or current-month leave activity"
          >
            <Table
              keyField="empId"
              columns={[
                {
                  key: 'empId',
                  label: 'Emp ID',
                  render: (r) => (
                    <span className="font-mono text-xs font-semibold text-[#1F3A5F] dark:text-teal-300 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md">
                      {r.empId}
                    </span>
                  ),
                },
                { key: 'name', label: 'Employee' },
                { key: 'department', label: 'Department' },
                { key: 'clNov', label: 'CL Used', align: 'right', render: (r) => r.novUsed.CL },
                { key: 'slNov', label: 'SL Used', align: 'right', render: (r) => r.novUsed.SL },
                { key: 'elNov', label: 'EL Used', align: 'right', render: (r) => r.novUsed.EL },
                {
                  key: 'totalNov',
                  label: 'Total Days',
                  align: 'right',
                  render: (r) => <span className="font-bold text-[#0F8B8D]">{r.totalUsedNov}</span>,
                },
              ]}
              data={empSummaryRows}
            />
          </Card>
        </div>
      )}

      {/* Apply Leave Modal (with Half Day, 5 Leave Types, Teammates Warning & Month Lock) */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply Leave"
        subtitle="Excludes Sundays & holidays automatically. Pending requests reserve leave balance until decided."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="apply-leave-form"
              disabled={
                Boolean(liveValidation.errors.balance) ||
                Boolean(liveValidation.errors.overlap) ||
                Boolean(liveValidation.errors.lock)
              }
            >
              Submit Leave Request
            </Button>
          </>
        }
      >
        <form id="apply-leave-form" onSubmit={handleApplySubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Employee *
            </label>
            <select
              value={form.empId}
              disabled={isEmployee}
              onChange={(e) => setForm({ ...form, empId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-75 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {scopedEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.id} — {emp.name} ({emp.department})
                </option>
              ))}
            </select>
            {(liveValidation.errors.overlap || liveValidation.errors.lock) && (
              <p className="mt-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                {liveValidation.errors.lock || liveValidation.errors.overlap}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Leave Type *
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {ALL_LEAVE_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type} — {ALL_LEAVE_TYPE_NAMES[type]}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isHalfDay}
                onChange={(e) =>
                  setForm({
                    ...form,
                    isHalfDay: e.target.checked,
                    to: e.target.checked ? form.from : form.to,
                  })
                }
                className="rounded border-slate-300 text-[#0F8B8D] focus:ring-[#0F8B8D]"
              />
              Half-Day Leave (0.5 day)
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                From Date *
              </label>
              <input
                type="date"
                value={form.from}
                onChange={(e) =>
                  setForm({
                    ...form,
                    from: e.target.value,
                    to: form.isHalfDay ? e.target.value : form.to < e.target.value ? e.target.value : form.to,
                  })
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                To Date *
              </label>
              <input
                type="date"
                disabled={form.isHalfDay}
                value={form.isHalfDay ? form.from : form.to}
                onChange={(e) => setForm({ ...form, to: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-55 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {submitAttempted && liveValidation.errors.to && (
                <p className="mt-1 text-xs text-red-600">{liveValidation.errors.to}</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 p-3.5 grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">Chargeable Leave Days</div>
              <div className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                {liveValidation.days} day(s)
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Available {form.type} {liveValidation.pendingReserved > 0 ? `(${liveValidation.pendingReserved}d reserved)` : ''}
              </div>
              <div
                className={`text-lg font-bold mt-0.5 ${
                  liveValidation.errors.balance
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {liveValidation.available === Infinity ? 'Unpaid (LOP)' : `${liveValidation.available} day(s)`}
              </div>
            </div>
          </div>

          {/* Teammates Away Overlap Warning */}
          {teammatesAway.length > 0 && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
              <Users className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
              <div>
                <span className="font-semibold">Teammates away on overlapping dates:</span>{' '}
                {teammatesAway
                  .map((p) => `${p.name} (${p.type}, ${formatDate(p.from)}–${formatDate(p.to)})`)
                  .join('; ')}
              </div>
            </div>
          )}

          {liveValidation.errors.balance && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3 py-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{liveValidation.errors.balance}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Reason *
            </label>
            <textarea
              rows={2}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g., Medical appointment / Family travel"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            {submitAttempted && liveValidation.errors.reason && (
              <p className="mt-1 text-xs text-red-600">{liveValidation.errors.reason}</p>
            )}
          </div>
        </form>
      </Modal>

      {/* Calendar Event Inspector Modal */}
      <Modal
        open={!!eventModalReq}
        onClose={() => setEventModalId(null)}
        title={eventModalReq ? `Leave Request ${eventModalReq.id}` : ''}
        subtitle={
          eventModalReq
            ? `${empNameMap[eventModalReq.empId]?.name || eventModalReq.empId} · ${formatDate(eventModalReq.from)} to ${formatDate(eventModalReq.to)}`
            : ''
        }
        footer={
          eventModalReq && (
            <>
              <Button variant="secondary" onClick={() => setEventModalId(null)}>
                Close
              </Button>
              {renderRequestActions(eventModalReq)}
            </>
          )
        }
      >
        {eventModalReq && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <Badge tone={leaveTypeTone(eventModalReq.type)} dot>
                {eventModalReq.type} — {ALL_LEAVE_TYPE_NAMES[eventModalReq.type]}
              </Badge>
              <Badge tone={leaveStatusTone(eventModalReq.status)} dot>
                {leaveStatusLabel(eventModalReq.status)}
              </Badge>
            </div>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-3.5 space-y-1.5 text-xs">
              <div>
                <span className="text-slate-500">Duration:</span>{' '}
                <span className="font-semibold text-slate-900 dark:text-white">
                  {eventModalReq.days ?? countLeaveDays(eventModalReq.from, eventModalReq.to)} day(s)
                  {eventModalReq.isHalfDay ? ' (Half Day)' : ''}
                </span>
              </div>
              <div>
                <span className="text-slate-500">Reason:</span>{' '}
                <span className="text-slate-800 dark:text-slate-200">{eventModalReq.reason}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Company Holiday Modal (HR Admin) */}
      <Modal
        open={holidayModalOpen}
        onClose={() => setHolidayModalOpen(false)}
        title="Add Company Holiday"
        subtitle="Added holidays are immediately reflected on FullCalendar & excluded from leave deductions."
        footer={
          <>
            <Button variant="secondary" onClick={() => setHolidayModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="holiday-form">
              Save Holiday
            </Button>
          </>
        }
      >
        <form id="holiday-form" onSubmit={handleAddHoliday} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Date *
              </label>
              <input
                type="date"
                required
                value={holidayForm.date}
                onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Category
              </label>
              <select
                value={holidayForm.type}
                onChange={(e) => setHolidayForm({ ...holidayForm, type: e.target.value })}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                <option value="National">National</option>
                <option value="Festival">Festival</option>
                <option value="Company">Company</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Holiday Name *
            </label>
            <input
              type="text"
              required
              value={holidayForm.name}
              onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
              placeholder="e.g., Year-End Shutdown"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Location Scope
            </label>
            <input
              type="text"
              value={holidayForm.location}
              onChange={(e) => setHolidayForm({ ...holidayForm, location: e.target.value })}
              placeholder="All Locations / Bengaluru / Mumbai"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
