import React, { useMemo, useState } from 'react';
import { History, Lock, Search, ShieldCheck } from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { Badge, Card, StatCard, Table } from '../components/ui/index.js';
import { formatDateTime } from '../lib/formatters.js';

export function AuditLogPage() {
  const { state } = useHrms();
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('All');

  const actions = useMemo(() => {
    const set = new Set(state.auditLog.map((entry) => entry.action));
    return ['All', ...Array.from(set)];
  }, [state.auditLog]);

  const stats = useMemo(() => {
    const reveals = state.auditLog.filter((e) =>
      e.action.toLowerCase().includes('reveal')
    ).length;
    const approvals = state.auditLog.filter((e) =>
      e.action.toLowerCase().includes('approve') ||
      e.action.toLowerCase().includes('regularization') ||
      e.action.toLowerCase().includes('payroll')
    ).length;
    return {
      total: state.auditLog.length,
      reveals,
      approvals,
      uniqueActions: Math.max(0, actions.length - 1),
    };
  }, [state.auditLog, actions]);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.auditLog.filter((entry) => {
      const matchesAction = actionFilter === 'All' || entry.action === actionFilter;
      const matchesQuery =
        !q ||
        entry.action.toLowerCase().includes(q) ||
        entry.record.toLowerCase().includes(q) ||
        String(entry.oldValue).toLowerCase().includes(q) ||
        String(entry.newValue).toLowerCase().includes(q);
      return matchesAction && matchesQuery;
    });
  }, [state.auditLog, search, actionFilter]);

  const columns = [
    {
      key: 'timestamp',
      label: 'Time',
      render: (row) => (
        <span className="text-xs font-mono text-slate-600 whitespace-nowrap">
          {formatDateTime(row.timestamp)}
        </span>
      ),
    },
    {
      key: 'user',
      label: 'User',
      render: (row) => (
        <Badge tone="teal" dot>
          {row.user}
        </Badge>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      render: (row) => <span className="font-semibold text-slate-900">{row.action}</span>,
    },
    {
      key: 'record',
      label: 'Record',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-1 rounded-md">
          {row.record}
        </span>
      ),
    },
    {
      key: 'oldValue',
      label: 'Old Value',
      render: (row) => (
        <span className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-600">
          {row.oldValue}
        </span>
      ),
    },
    {
      key: 'newValue',
      label: 'New Value',
      render: (row) => (
        <span className="inline-block rounded-md bg-teal-50 px-2 py-0.5 text-xs font-mono font-semibold text-[#0F8B8D] ring-1 ring-inset ring-teal-600/20">
          {row.newValue}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top Audit Summary Cards */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard
          label="Total Logged Events"
          value={stats.total}
          subtext={`${stats.uniqueActions} distinct event types recorded`}
          icon={History}
          tone="navy"
        />
        <StatCard
          label="Sensitive Data Reveals"
          value={stats.reveals}
          subtext="Logged whenever masked PII/salary is unmasked"
          icon={ShieldCheck}
          tone="teal"
        />
        <StatCard
          label="Approvals & Locks"
          value={stats.approvals}
          subtext="Leave, regularization & payroll status actions"
          icon={Lock}
          tone="amber"
        />
      </div>

      <Card
        title="Activity & Compliance Audit Trail"
        subtitle="Every employee edit, sensitive field reveal, attendance change, leave approval, payroll lock, and report export is recorded here."
        action={<Badge tone="navy">{filteredLogs.length} entries</Badge>}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search record, action, value..."
                aria-label="Search audit log"
                className="pl-9 pr-3 py-2 w-72 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
            </div>

            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              aria-label="Filter by audit action"
              className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {actions.map((act) => (
                <option key={act} value={act}>
                  {act === 'All' ? 'All Actions' : act}
                </option>
              ))}
            </select>
          </div>

          {/* Interactive quick filter chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            {actions.slice(0, 5).map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => setActionFilter(act)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium border transition-colors cursor-pointer ${
                  actionFilter === act
                    ? 'bg-[#1F3A5F] text-white border-[#1F3A5F]'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-white'
                }`}
              >
                {act}
              </button>
            ))}
          </div>
        </div>

        <Table
          columns={columns}
          data={filteredLogs}
          emptyMessage="No audit log entries match your filter."
        />
      </Card>
    </div>
  );
}
