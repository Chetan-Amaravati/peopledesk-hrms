import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Building2,
  FileBarChart2,
  IndianRupee,
  Megaphone,
  TrendingDown,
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
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useHrms } from '../../context/HrmsContext.jsx';
import { Badge, Button, Card, StatCard } from '../../components/ui/index.js';
import { buildDashboardData, buildFiveReports } from '../../lib/reports.js';
import { formatCurrency, formatPercent } from '../../lib/formatters.js';

function ChartTooltip({ active, payload, label, formatter }) {
  if (!active || !payload?.length) return null;
  const entry = payload[0];
  return (
    <div className="rounded-xl bg-slate-900/95 text-white px-3.5 py-2 shadow-xl border border-white/10 text-xs">
      <div className="font-semibold text-slate-200 mb-0.5">{label || entry?.name}</div>
      <div className="font-bold text-teal-300 tabular-nums">
        {formatter ? formatter(entry.value) : entry.value}
      </div>
    </div>
  );
}

export function CeoDashboard() {
  const { session, company, state } = useHrms();
  const dashboard = useMemo(() => buildDashboardData(state), [state]);
  const reports = useMemo(() => buildFiveReports(state), [state]);

  const deptCostData = useMemo(() => {
    const byDept = {};
    for (const row of reports.payrollSummary.rows) {
      byDept[row.department] = (byDept[row.department] || 0) + row.employerCost;
    }
    return Object.entries(byDept).map(([department, cost]) => ({ department, cost }));
  }, [reports.payrollSummary.rows]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      <div className="rounded-2xl bg-gradient-to-r from-[#111E33] via-[#1F3A5F] to-[#174E63] p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Badge tone="teal" dot>
            CEO Executive View · {company.name}
          </Badge>
          <h2 className="text-xl font-bold tracking-tight">
            Welcome, {session?.name} — Company Pulse ({state.month})
          </h2>
          <p className="text-xs text-slate-200/90 max-w-2xl">
            {reports.headcount.closing} active employees across {company.departments.length} departments,
            with {formatPercent(dashboard.kpis.avgAttendancePct)} attendance and{' '}
            {formatCurrency(dashboard.kpis.employerCost)} monthly employer payroll outlay.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/payroll">
            <Button variant="glass" size="sm">
              <IndianRupee className="h-3.5 w-3.5" />
              Payroll Overview
            </Button>
          </Link>
          <Link to="/reports">
            <Button variant="white" size="sm">
              <FileBarChart2 className="h-3.5 w-3.5" />
              Executive Reports
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Active Headcount"
          value={reports.headcount.closing}
          subtext={`Opening ${reports.headcount.opening} · +${reports.headcount.joinerCount} / -${reports.headcount.exitCount}`}
          icon={Users}
          tone="navy"
          to="/employees"
        />
        <StatCard
          label="Monthly Attrition"
          value={formatPercent(reports.headcount.attritionPct)}
          subtext={`${reports.headcount.exitCount} exit(s) in ${state.month}`}
          icon={TrendingDown}
          tone="amber"
          to="/reports"
        />
        <StatCard
          label="Company Attendance"
          value={formatPercent(dashboard.kpis.avgAttendancePct)}
          subtext={`Target: ${(state.settings.attendanceTarget * 100).toFixed(0)}%`}
          icon={TrendingUp}
          tone="green"
          to="/attendance"
        />
        <StatCard
          label="Total Employer CTC"
          value={formatCurrency(dashboard.kpis.employerCost)}
          subtext={`Net pay: ${formatCurrency(dashboard.kpis.netPayroll)}`}
          icon={Building2}
          tone="teal"
          to="/payroll"
        />
      </div>

      <div className="grid grid-cols-12 gap-5">
        <Card
          className="col-span-7"
          title="Department Payroll Outlay (Rs)"
          subtitle="Total employer cost by department"
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptCostData} margin={{ top: 10, right: 16, left: 6, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                <Tooltip content={<ChartTooltip formatter={(v) => formatCurrency(v)} />} />
                <Bar dataKey="cost" fill="#0F8B8D" radius={[8, 8, 0, 0]} barSize={40} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          className="col-span-5"
          title="Headcount & Announcements"
          subtitle="Workforce split & executive broadcasts"
        >
          <div className="space-y-4">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dashboard.departmentHeadcount}
                    dataKey="count"
                    nameKey="department"
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={64}
                    paddingAngle={3}
                  >
                    {dashboard.departmentHeadcount.map((d, i) => (
                      <Cell
                        key={d.department}
                        fill={['#1F3A5F', '#0F8B8D', '#4F46E5', '#D97706', '#059669', '#64748B'][i % 6]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip formatter={(v) => `${v} staff`} />} />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
              {(company.announcements || []).slice(0, 2).map((ann) => (
                <div
                  key={ann.id}
                  className="flex items-start gap-2 rounded-xl bg-slate-50/70 dark:bg-slate-800/50 p-2.5 text-xs"
                >
                  <Megaphone className="h-4 w-4 text-[#0F8B8D] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{ann.title}</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">{ann.author}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </motion.div>
  );
}
