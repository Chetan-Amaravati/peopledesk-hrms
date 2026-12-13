import React, { useMemo, useState } from 'react';
import { CalendarOff, Check, Plus, X, AlertCircle, CheckCircle2 } from 'lucide-react';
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
  validateLeaveRequest,
} from '../lib/leave.js';
import { formatDate } from '../lib/formatters.js';

function leaveStatusTone(status) {
  if (status === 'Approved') return 'green';
  if (status === 'Rejected') return 'red';
  return 'amber';
}

function leaveTypeTone(type) {
  if (type === 'CL') return 'teal';
  if (type === 'SL') return 'amber';
  return 'navy';
}

function BalanceBar({ balance, total, colorClass }) {
  const pct = total > 0 ? Math.max(0, Math.min(100, (balance / total) * 100)) : 0;
  return (
    <div className="flex items-center justify-end gap-2">
      <div className="w-14 h-1.5 rounded-full bg-slate-100 overflow-hidden">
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
  const { state, dispatch } = useHrms();
  const [activeTab, setActiveTab] = useState('requests');
  const [statusFilter, setStatusFilter] = useState('All');

  const [applyOpen, setApplyOpen] = useState(false);
  const [form, setForm] = useState({
    empId: state.employees[0]?.id || 'EMP001',
    type: 'CL',
    from: '2026-11-26',
    to: '2026-11-26',
    reason: '',
  });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [banner, setBanner] = useState('');

  const empNameMap = useMemo(() => {
    const map = {};
    for (const emp of state.employees) {
      map[emp.id] = emp;
    }
    return map;
  }, [state.employees]);

  const leaveByType = useMemo(
    () => summarizeLeavesByType(state.leaves),
    [state.leaves]
  );

  const employeeSummaries = useMemo(
    () =>
      summarizeLeavesByEmployee(
        state.employees,
        state.leaves,
        state.leaveUsedTillOct,
        state.settings
      ),
    [state.employees, state.leaves, state.leaveUsedTillOct, state.settings]
  );

  const filteredRequests = useMemo(() => {
    return state.leaves.filter(
      (req) => statusFilter === 'All' || req.status === statusFilter
    );
  }, [state.leaves, statusFilter]);

  const liveValidation = useMemo(
    () =>
      validateLeaveRequest(
        form,
        state.leaves,
        state.leaveUsedTillOct,
        state.settings
      ),
    [form, state.leaves, state.leaveUsedTillOct, state.settings]
  );

  const openApplyModal = () => {
    setForm({
      empId: state.employees[0]?.id || 'EMP001',
      type: 'CL',
      from: '2026-11-26',
      to: '2026-11-26',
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
      to: form.to,
      status: 'Pending',
      reason: form.reason.trim(),
    };

    dispatch({ type: 'ADD_LEAVE', payload: newReq });
    setApplyOpen(false);
    setBanner(
      `Submitted leave request ${newReq.id} for ${empNameMap[newReq.empId]?.name || newReq.empId} (${liveValidation.days} day(s)).`
    );
  };

  const requestColumns = [
    {
      key: 'id',
      label: 'Req ID',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-1 rounded-md">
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
            <div className="font-semibold text-slate-900">
              {emp ? emp.name : row.empId}
            </div>
            <div className="text-xs text-slate-500">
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
          {row.type} · {LEAVE_TYPE_NAMES[row.type]}
        </Badge>
      ),
    },
    {
      key: 'dates',
      label: 'Period',
      render: (row) => (
        <span className="whitespace-nowrap font-medium">
          {formatDate(row.from)}
          {row.from !== row.to ? ` → ${formatDate(row.to)}` : ''}
        </span>
      ),
    },
    {
      key: 'days',
      label: 'Days',
      align: 'right',
      render: (row) => (
        <span className="font-bold text-slate-900">
          {countLeaveDays(row.from, row.to)}
        </span>
      ),
    },
    { key: 'reason', label: 'Reason' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge tone={leaveStatusTone(row.status)} dot>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) =>
        row.status === 'Pending' ? (
          <div className="flex items-center justify-end gap-1.5">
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
              Approve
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
          </div>
        ) : (
          <span className="text-xs text-slate-400">Processed</span>
        ),
    },
  ];

  const balanceColumns = [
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
          <div className="text-xs text-slate-500">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'clNov',
      label: 'CL Used Nov',
      align: 'right',
      render: (row) => row.novUsed.CL,
    },
    {
      key: 'slNov',
      label: 'SL Used Nov',
      align: 'right',
      render: (row) => row.novUsed.SL,
    },
    {
      key: 'elNov',
      label: 'EL Used Nov',
      align: 'right',
      render: (row) => row.novUsed.EL,
    },
    {
      key: 'clBal',
      label: 'CL Balance',
      align: 'right',
      render: (row) => (
        <BalanceBar
          balance={row.balance.CL}
          total={row.entitlement.CL}
          colorClass="bg-[#0F8B8D]"
        />
      ),
    },
    {
      key: 'slBal',
      label: 'SL Balance',
      align: 'right',
      render: (row) => (
        <BalanceBar
          balance={row.balance.SL}
          total={row.entitlement.SL}
          colorClass="bg-amber-500"
        />
      ),
    },
    {
      key: 'elBal',
      label: 'EL Balance',
      align: 'right',
      render: (row) => (
        <BalanceBar
          balance={row.balance.EL}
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
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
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

      {/* Balance Cards per Leave Type */}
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
          label="Total Approved Leave (Nov)"
          value={`${leaveByType.total} days`}
          subtext="Sundays excluded from leave count"
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      {/* Tabs + Action Bar */}
      <Card bodyClassName="py-3 px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'requests', label: 'Requests', count: state.leaves.length },
              { id: 'balances', label: 'Balances', count: employeeSummaries.length },
              { id: 'summary', label: 'Monthly Summary' },
            ]}
          />

          <div className="flex items-center gap-3">
            {activeTab === 'requests' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter leave requests by status"
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                <option value="All">All Statuses</option>
                <option value="Approved">Approved</option>
                <option value="Pending">Pending</option>
                <option value="Rejected">Rejected</option>
              </select>
            )}
            <Button onClick={openApplyModal}>
              <Plus className="h-4 w-4" />
              Apply leave
            </Button>
          </div>
        </div>
      </Card>

      {activeTab === 'requests' && (
        <Card
          title="Leave Requests (November 2026)"
          subtitle="Days exclude Sundays. Approving a pending November request syncs the attendance register automatically."
        >
          <Table
            columns={requestColumns}
            data={filteredRequests}
            emptyMessage="No leave requests match this status."
          />
        </Card>
      )}

      {activeTab === 'balances' && (
        <Card
          title="Employee Leave Balances"
          subtitle="Balance = Entitlement − Used till October − Approved in November (Sundays excluded)."
        >
          <Table columns={balanceColumns} data={employeeSummaries} keyField="empId" />
        </Card>
      )}

      {activeTab === 'summary' && (
        <div className="grid grid-cols-1 gap-5">
          <Card
            title="Monthly Leave Summary by Type"
            subtitle="Approved leave consumption across the company in November 2026"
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
                {
                  key: 'entitlement',
                  label: 'Annual Entitlement',
                  align: 'right',
                },
                {
                  key: 'requestCount',
                  label: 'Approved Requests',
                  align: 'right',
                },
                {
                  key: 'daysUsed',
                  label: 'Total Days Used (Nov)',
                  align: 'right',
                  render: (r) => <span className="font-bold text-[#1F3A5F]">{r.daysUsed}</span>,
                },
              ]}
              data={typeSummaryRows}
              footer={
                <tr>
                  <td className="px-4 py-3" colSpan={4}>
                    Total Approved Leave Days (November 2026)
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-[#0F8B8D]">
                    {leaveByType.total}
                  </td>
                </tr>
              }
            />
          </Card>

          <Card
            title="Monthly Leave Summary by Employee"
            subtitle="Employees with prior or current-month leave activity"
          >
            <Table
              keyField="empId"
              columns={[
                {
                  key: 'empId',
                  label: 'Emp ID',
                  render: (r) => (
                    <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-1 rounded-md">
                      {r.empId}
                    </span>
                  ),
                },
                { key: 'name', label: 'Employee' },
                { key: 'department', label: 'Department' },
                {
                  key: 'clNov',
                  label: 'CL (Nov)',
                  align: 'right',
                  render: (r) => r.novUsed.CL,
                },
                {
                  key: 'slNov',
                  label: 'SL (Nov)',
                  align: 'right',
                  render: (r) => r.novUsed.SL,
                },
                {
                  key: 'elNov',
                  label: 'EL (Nov)',
                  align: 'right',
                  render: (r) => r.novUsed.EL,
                },
                {
                  key: 'totalNov',
                  label: 'Total Nov Days',
                  align: 'right',
                  render: (r) => <span className="font-bold text-[#0F8B8D]">{r.totalUsedNov}</span>,
                },
              ]}
              data={empSummaryRows}
            />
          </Card>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal
        open={applyOpen}
        onClose={() => setApplyOpen(false)}
        title="Apply Leave"
        subtitle="Leave days automatically exclude Sundays and are blocked if they exceed available balance."
        footer={
          <>
            <Button variant="secondary" onClick={() => setApplyOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="apply-leave-form"
              disabled={!!liveValidation.errors.balance}
            >
              Submit Leave Request
            </Button>
          </>
        }
      >
        <form id="apply-leave-form" onSubmit={handleApplySubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Employee *
            </label>
            <select
              value={form.empId}
              onChange={(e) => setForm({ ...form, empId: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {state.employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.id} — {emp.name} ({emp.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Leave Type *
            </label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {LEAVE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type} — {LEAVE_TYPE_NAMES[type]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                From Date *
              </label>
              <input
                type="date"
                value={form.from}
                onChange={(e) => setForm({ ...form, from: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {submitAttempted && liveValidation.errors.from && (
                <p className="mt-1 text-xs text-red-600">{liveValidation.errors.from}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                To Date *
              </label>
              <input
                type="date"
                value={form.to}
                onChange={(e) => setForm({ ...form, to: e.target.value })}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {submitAttempted && liveValidation.errors.to && (
                <p className="mt-1 text-xs text-red-600">{liveValidation.errors.to}</p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <div className="text-xs text-slate-500">Leave Days (excl. Sundays)</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">
                {liveValidation.days} day(s)
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Available {form.type} Balance</div>
              <div
                className={`text-lg font-bold mt-0.5 ${
                  liveValidation.days > liveValidation.available
                    ? 'text-red-600'
                    : 'text-emerald-700'
                }`}
              >
                {liveValidation.available} day(s)
              </div>
            </div>
          </div>

          {liveValidation.errors.balance && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{liveValidation.errors.balance}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Reason *
            </label>
            <textarea
              rows={2}
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g., Medical appointment / Personal work"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            {submitAttempted && liveValidation.errors.reason && (
              <p className="mt-1 text-xs text-red-600">{liveValidation.errors.reason}</p>
            )}
          </div>
        </form>
      </Modal>
    </div>
  );
}
