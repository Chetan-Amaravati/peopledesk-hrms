import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Cake,
  CalendarCheck,
  Check,
  FileBarChart2,
  IndianRupee,
  Megaphone,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useHrms } from '../../context/HrmsContext.jsx';
import { Badge, Button, Card, StatCard } from '../../components/ui/index.js';
import { buildDashboardData } from '../../lib/reports.js';
import {
  canApproveRequest,
  computeTodaySnapshot,
  getCelebrationsInMonth,
} from '../../lib/v2Rules.js';
import { TODAY_DAY_INDEX, TODAY_ISO, TODAY_MONTH } from '../../data/demoCompanies.js';
import { formatCurrency, formatDate, formatPercent } from '../../lib/formatters.js';

function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  const displayLabel = entry?.payload?.fullName || label || entry?.name;
  const displayVal = formatter ? formatter(entry.value) : entry.value;
  return (
    <div className="rounded-xl bg-slate-900/95 text-white px-3.5 py-2 shadow-xl border border-white/10 text-xs">
      <div className="font-semibold text-slate-200 mb-0.5">{displayLabel}</div>
      <div className="font-bold text-teal-300 tabular-nums">{displayVal}</div>
    </div>
  );
}

export function HrDashboard() {
  const { session, company, state, dispatch } = useHrms();
  const [pulseTab, setPulseTab] = useState('alerts');

  const dashboard = useMemo(() => buildDashboardData(state), [state]);
  const { kpis } = dashboard;

  const todaySnap = useMemo(
    () =>
      computeTodaySnapshot(
        company.employees,
        company.attendanceByMonth?.[TODAY_MONTH] || {},
        TODAY_DAY_INDEX,
        company.punchesByDate?.[TODAY_ISO] || {}
      ),
    [company]
  );

  const celebrations = useMemo(
    () => getCelebrationsInMonth(company.employees, '12', 2026),
    [company.employees]
  );

  const pendingLeaves = useMemo(
    () =>
      company.leaves.filter(
        (l) =>
          l.status === 'Pending' ||
          l.status === 'Pending_Manager' ||
          l.status === 'Pending_HR'
      ),
    [company.leaves]
  );

  const pendingRegs = useMemo(
    () => (company.regularizations || []).filter((r) => r.status === 'Pending'),
    [company.regularizations]
  );

  const empNameMap = useMemo(() => {
    const m = {};
    for (const e of company.employees) m[e.id] = e;
    return m;
  }, [company.employees]);

  const totalPendingCount = pendingLeaves.length + pendingRegs.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* Clean Executive Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#172C48] via-[#1F3A5F] to-[#0E7476] px-6 py-5 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-teal-200/90 flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Today · {formatDate(TODAY_ISO)} · {company.name}</span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">
            Welcome back, {session?.name}
          </h2>
          <p className="text-xs text-slate-200/90">
            {todaySnap.present + todaySnap.late} of {todaySnap.totalActive} checked in today ·{' '}
            {state.month} avg attendance {formatPercent(kpis.avgAttendancePct)} ·{' '}
            {totalPendingCount} approval(s) pending
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link to="/attendance">
            <Button variant="glass" size="sm">
              <CalendarCheck className="h-3.5 w-3.5" />
              Attendance
            </Button>
          </Link>
          <Link to="/reports">
            <Button variant="white" size="sm">
              <FileBarChart2 className="h-3.5 w-3.5" />
              Export Reports
            </Button>
          </Link>
        </div>
      </div>

      {/* Single Balanced 4-Card KPI Row */}
      <div className="grid grid-cols-4 gap-5">
        <StatCard
          label="Checked In Today"
          value={`${todaySnap.present + todaySnap.late} / ${todaySnap.totalActive}`}
          subtext={`${todaySnap.late} late · ${todaySnap.onLeave} leave · ${todaySnap.absent} absent`}
          icon={UserCheck}
          tone="green"
          to="/attendance"
        />
        <StatCard
          label="Active Headcount"
          value={todaySnap.totalActive}
          subtext={`${kpis.headcount} in cycle · Avg att ${formatPercent(kpis.avgAttendancePct)}`}
          icon={Users}
          tone="navy"
          to="/employees"
        />
        <StatCard
          label="Pending Approvals"
          value={totalPendingCount}
          subtext={`${pendingLeaves.length} leave · ${pendingRegs.length} regularization`}
          icon={AlertTriangle}
          tone="amber"
          to="/leave"
        />
        <StatCard
          label={`Net Payroll (${state.month})`}
          value={formatCurrency(kpis.netPayroll)}
          subtext={`Employer cost ${formatCurrency(kpis.employerCost)} · ${kpis.payrollStatus}`}
          icon={IndianRupee}
          tone="teal"
          to="/payroll"
        />
      </div>

      {/* Main Row: Department Headcount Chart + Pending Approvals Inbox */}
      <div className="grid grid-cols-12 gap-5">
        <Card
          className="col-span-6"
          title="Headcount by Department"
          subtitle={`Workforce distribution across ${company.name}`}
          action={<Badge tone="navy">{kpis.headcount} Staff</Badge>}
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboard.departmentHeadcount}
                margin={{ top: 10, right: 12, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip formatter={(v) => `${v} employees`} />} />
                <Bar dataKey="count" fill="#1F3A5F" radius={[8, 8, 0, 0]} barSize={36} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          className="col-span-6"
          title="Pending Approvals"
          subtitle="Approve or reject leave & regularization requests directly"
          action={<Badge tone="amber" dot>{totalPendingCount} open</Badge>}
        >
          {totalPendingCount === 0 ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              All leave and regularization requests are settled.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pendingLeaves.slice(0, 3).map((req) => {
                const emp = empNameMap[req.empId];
                const allowed = canApproveRequest(session?.empId, req.empId);
                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge tone="teal">{req.type}</Badge>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {emp?.name || req.empId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {formatDate(req.from)} to {formatDate(req.to)} · {req.reason}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        disabled={!allowed}
                        onClick={() =>
                          dispatch({
                            type: 'RESOLVE_LEAVE',
                            payload: { id: req.id, status: 'Approved' },
                          })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!allowed}
                        onClick={() =>
                          dispatch({
                            type: 'RESOLVE_LEAVE',
                            payload: { id: req.id, status: 'Rejected' },
                          })
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}

              {pendingRegs.slice(0, 2).map((reg) => {
                const allowed = canApproveRequest(session?.empId, reg.empId);
                return (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge tone="amber">{reg.currentCode} → {reg.proposedCode}</Badge>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {reg.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {formatDate(reg.isoDate)} · {reg.reason}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        size="sm"
                        disabled={!allowed}
                        onClick={() =>
                          dispatch({
                            type: 'RESOLVE_REGULARIZATION',
                            payload: { id: reg.id, decision: 'Approved' },
                          })
                        }
                      >
                        <Check className="h-3.5 w-3.5" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={!allowed}
                        onClick={() =>
                          dispatch({
                            type: 'RESOLVE_REGULARIZATION',
                            payload: { id: reg.id, decision: 'Rejected' },
                          })
                        }
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom Row: Payroll Cost Split + Clean Tabbed HR Feed */}
      <div className="grid grid-cols-12 gap-5">
        <Card
          className="col-span-5"
          title="Payroll Cost Split"
          subtitle={`Total employer cost for ${state.month}`}
          action={<Badge tone="teal">{formatCurrency(kpis.employerCost)}</Badge>}
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dashboard.payrollCostSplit}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="44%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {dashboard.payrollCostSplit.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip formatter={(v) => formatCurrency(v)} />} />
                <Legend verticalAlign="bottom" height={38} wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          className="col-span-7"
          title="Company Pulse"
          subtitle="Policy flags, announcements, and December celebrations"
          action={
            <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 dark:bg-slate-800 p-1 border border-slate-200/60 dark:border-slate-700">
              {[
                { id: 'alerts', label: `Alerts (${dashboard.needsAttention.length})` },
                { id: 'announcements', label: 'Announcements' },
                { id: 'celebrations', label: 'Celebrations' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setPulseTab(t.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                    pulseTab === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          }
        >
          {pulseTab === 'alerts' && (
            <div className="space-y-2">
              {dashboard.needsAttention.slice(0, 4).map((item) => (
                <Link
                  key={item.id}
                  to={item.route}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 px-3.5 py-2.5 hover:border-[#0F8B8D]/50 transition-colors group"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.detail}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0F8B8D] shrink-0" />
                </Link>
              ))}
            </div>
          )}

          {pulseTab === 'announcements' && (
            <div className="space-y-2.5">
              {(company.announcements || []).map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 p-3.5 text-xs"
                >
                  <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                    <Megaphone className="h-3.5 w-3.5 text-[#0F8B8D]" />
                    {ann.title}
                  </div>
                  <p className="text-slate-500 dark:text-slate-400 mt-1">{ann.body}</p>
                </div>
              ))}
            </div>
          )}

          {pulseTab === 'celebrations' && (
            <div className="space-y-2">
              {[...celebrations.birthdays.slice(0, 3), ...celebrations.anniversaries.slice(0, 2)].map(
                (item) => (
                  <div
                    key={`${item.empId}-${item.kind}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Cake className="h-3.5 w-3.5 text-pink-500 shrink-0" />
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400">
                        · {item.department}
                      </span>
                    </div>
                    <Badge tone={item.kind === 'Birthday' ? 'teal' : 'amber'}>
                      {item.kind} · {formatDate(item.date).slice(0, 6)}
                    </Badge>
                  </div>
                )
              )}
            </div>
          )}
        </Card>
      </div>
    </motion.div>
  );
}
