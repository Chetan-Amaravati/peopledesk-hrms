import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  CalendarOff,
  ClipboardList,
  FileBarChart2,
  IndianRupee,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useHrms } from '../context/HrmsContext.jsx';
import { Badge, Button, Card, StatCard } from '../components/ui/index.js';
import { buildDashboardData } from '../lib/reports.js';
import { formatCurrency, formatPercent } from '../lib/formatters.js';

function severityTone(sev) {
  if (sev === 'red') return 'red';
  if (sev === 'amber') return 'amber';
  return 'teal';
}

function CustomChartTooltip({ active, payload, label, formatter }) {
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

export function DashboardPage() {
  const { state } = useHrms();
  const dashboard = useMemo(() => buildDashboardData(state), [state]);
  const { kpis } = dashboard;

  return (
    <div className="space-y-6">
      {/* Interactive Executive Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#1F3A5F] via-[#1C3D63] to-[#0F7D80] p-6 text-white shadow-lg shadow-slate-900/10">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[11px] font-medium text-teal-100 ring-1 ring-white/15">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              November 2026 Cycle · {state.company}
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              Good afternoon, HR Admin — {kpis.headcount} employees active this cycle
            </h2>
            <p className="text-xs text-slate-200/90 max-w-2xl">
              Company attendance stands at{' '}
              <strong className="text-white">{formatPercent(kpis.avgAttendancePct)}</strong>,
              payroll status is <strong className="text-white">{kpis.payrollStatus}</strong>, and{' '}
              <strong className="text-white">{dashboard.needsAttention.length} items</strong>{' '}
              need your review below.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link to="/attendance">
              <Button variant="glass" size="sm">
                <CalendarCheck className="h-3.5 w-3.5" />
                Review Attendance
              </Button>
            </Link>
            <Link to="/payroll">
              <Button variant="glass" size="sm">
                <IndianRupee className="h-3.5 w-3.5" />
                Open Payroll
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
      </div>

      {/* Clickable KPI Cards */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard
          label="Total Headcount (Nov 2026)"
          value={kpis.headcount}
          subtext={`Closing active: ${kpis.closingHeadcount} (1 joiner, 1 exit)`}
          icon={Users}
          tone="navy"
          to="/employees"
        />
        <StatCard
          label="Monthly Present Summary"
          value={`${kpis.totalPresentDays} / ${kpis.totalWorkingDays} days`}
          subtext="Present + Late days across working days"
          icon={CalendarCheck}
          tone="teal"
          to="/attendance"
        />
        <StatCard
          label="Average Attendance %"
          value={formatPercent(kpis.avgAttendancePct)}
          subtext={`Target: ${(state.settings.attendanceTarget * 100).toFixed(0)}%`}
          icon={TrendingUp}
          tone="green"
          to="/attendance"
        />
        <StatCard
          label="Leave Days Taken"
          value={`${kpis.leaveDaysTaken} days`}
          subtext="Approved CL + SL + EL (excl. Sundays)"
          icon={CalendarOff}
          tone="amber"
          to="/leave"
        />
        <StatCard
          label="Net Payroll (5 Employees)"
          value={formatCurrency(kpis.netPayroll)}
          subtext={`Employer cost ${formatCurrency(kpis.employerCost)} · ${kpis.payrollStatus}`}
          icon={IndianRupee}
          tone="teal"
          to="/payroll"
        />
        <StatCard
          label="Pending Onboarding Items"
          value={kpis.pendingOnboardingItems}
          subtext={`${state.onboarding?.employeeId}: ${formatPercent(kpis.onboardingPct)} verified`}
          icon={ClipboardList}
          tone="navy"
          to="/onboarding"
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-2 gap-5">
        <Card
          title="Headcount by Department"
          subtitle="Active & notice-period employees across 5 departments"
          action={<Badge tone="navy">{kpis.headcount} Total</Badge>}
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboard.departmentHeadcount}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="deptBarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1F3A5F" stopOpacity={1} />
                    <stop offset="100%" stopColor="#3B6294" stopOpacity={0.85} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  content={<CustomChartTooltip formatter={(v) => `${v} employees`} />}
                />
                <Bar dataKey="count" fill="url(#deptBarGrad)" radius={[8, 8, 0, 0]} barSize={42} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title="Attendance % by Employee"
          subtitle="Dashed line marks 90% target. Below-target attendance is highlighted in red."
          action={<Badge tone="teal">Avg {formatPercent(kpis.avgAttendancePct)}</Badge>}
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dashboard.attendanceByEmployee}
                margin={{ top: 10, right: 16, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="shortName" tick={{ fontSize: 11, fill: '#475569' }} axisLine={false} tickLine={false} />
                <YAxis domain={[70, 100]} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                <Tooltip
                  cursor={{ fill: '#F1F5F9' }}
                  content={<CustomChartTooltip formatter={(v) => `${Number(v).toFixed(1)}%`} />}
                />
                <ReferenceLine y={90} stroke="#DC2626" strokeDasharray="4 4" />
                <Bar dataKey="attendancePct" radius={[8, 8, 0, 0]} barSize={28}>
                  {dashboard.attendanceByEmployee.map((entry) => (
                    <Cell
                      key={entry.empId}
                      fill={entry.belowTarget ? '#DC2626' : '#0F8B8D'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      {/* Row 2: Payroll Cost Split & Needs Attention */}
      <div className="grid grid-cols-5 gap-5">
        <Card
          className="col-span-2"
          title="Payroll Cost Split"
          subtitle="Total employer cost breakdown (Rs)"
          action={<Badge tone="teal">{formatCurrency(kpis.employerCost)}</Badge>}
        >
          <div className="relative h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={dashboard.payrollCostSplit}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="44%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {dashboard.payrollCostSplit.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={<CustomChartTooltip formatter={(v) => formatCurrency(v)} />}
                />
                <Legend verticalAlign="bottom" height={42} wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-x-0 top-[44%] -translate-y-1/2 text-center">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Total CTC
              </div>
              <div className="text-sm font-bold text-[#1F3A5F] tabular-nums">
                {formatCurrency(kpis.employerCost)}
              </div>
            </div>
          </div>
        </Card>

        <Card
          className="col-span-3"
          title="Needs Attention"
          subtitle="Click any alert to jump straight to the action screen"
          action={
            <Badge tone="amber" dot>
              <AlertTriangle className="h-3.5 w-3.5" />
              {dashboard.needsAttention.length} items
            </Badge>
          }
        >
          {dashboard.needsAttention.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              All clear! No pending exceptions for November 2026.
            </p>
          ) : (
            <div className="space-y-2">
              {dashboard.needsAttention.map((item) => (
                <Link
                  key={item.id}
                  to={item.route}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200/70 bg-slate-50/50 px-3.5 py-2.5 hover:bg-white hover:border-[#0F8B8D]/40 hover:shadow-xs transition-all duration-150 group"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <Badge tone={severityTone(item.severity)} dot>
                        {item.category}
                      </Badge>
                      <span className="text-sm font-medium text-slate-900 truncate group-hover:text-[#1F3A5F]">
                        {item.title}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">{item.detail}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-[#0F8B8D] group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
