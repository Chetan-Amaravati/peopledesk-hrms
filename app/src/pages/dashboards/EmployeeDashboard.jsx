import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Calendar,
  CalendarOff,
  Clock,
  IndianRupee,
  LogIn,
  LogOut,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import { useHrms } from '../../context/HrmsContext.jsx';
import { Badge, Button, Card, StatCard } from '../../components/ui/index.js';
import { calculateLeaveBalances } from '../../lib/leave.js';
import { summarizeAttendance } from '../../lib/attendance.js';
import { calculateEmployeePayroll } from '../../lib/payroll.js';
import { getNextHoliday } from '../../lib/v2Rules.js';
import { TODAY_ISO } from '../../data/demoCompanies.js';
import { formatCurrency, formatDate, formatPercent } from '../../lib/formatters.js';

export function EmployeeDashboard() {
  const { session, company, state, punchIn, punchOut } = useHrms();
  const empId = session?.empId || company.employees[0]?.id;
  const emp = company.employees.find((e) => e.id === empId) || company.employees[0];

  const todayPunch = company.punchesByDate?.[TODAY_ISO]?.[empId] || null;
  const isCheckedIn = Boolean(todayPunch?.checkInAt && !todayPunch?.checkOutAt);
  const isCheckedOut = Boolean(todayPunch?.checkOutAt);

  const shift = company.shifts?.find((s) => s.id === emp?.shiftId) || company.shifts?.[0];

  const leaveBalance = useMemo(
    () =>
      calculateLeaveBalances(
        empId,
        company.leaves,
        company.leaveUsedTillOct,
        company.settings
      ),
    [empId, company]
  );

  const monthAtt = useMemo(
    () =>
      summarizeAttendance(
        company.attendanceByMonth?.[state.month]?.[empId] || [],
        company.settings
      ),
    [company, state.month, empId]
  );

  const myPayroll = useMemo(() => {
    const struct = company.salaryStructures?.[empId];
    if (!struct) return null;
    return calculateEmployeePayroll(empId, struct, monthAtt, company.settings);
  }, [company, empId, monthAtt]);

  const nextHoliday = useMemo(
    () => getNextHoliday(company.holidays, TODAY_ISO),
    [company.holidays]
  );

  const myLeaves = useMemo(
    () => company.leaves.filter((l) => l.empId === empId).slice(0, 5),
    [company.leaves, empId]
  );

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      {/* Interactive Self-Service Check-In Hero */}
      <div className="rounded-2xl bg-gradient-to-r from-[#172C48] via-[#1F3A5F] to-[#0E7476] p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Badge tone="teal" dot>
              Employee Self Service · {emp?.id}
            </Badge>
            <span className="text-xs text-teal-100/90">
              {shift?.name} ({shift?.start} – {shift?.end})
            </span>
          </div>
          <h2 className="text-xl font-bold tracking-tight">
            Hello, {emp?.name} — {formatDate(TODAY_ISO)}
          </h2>
          <p className="text-xs text-slate-200/90">
            {isCheckedOut
              ? `Shift completed today: Checked in at ${todayPunch.checkInAt.slice(11, 16)}, out at ${todayPunch.checkOutAt.slice(11, 16)} (${todayPunch.workedHours} hrs).`
              : isCheckedIn
              ? `Checked in at ${todayPunch.checkInAt.slice(11, 16)} (${todayPunch.isLate ? 'Marked Late' : 'On Time'}) — live synced across open tabs.`
              : 'You have not checked in yet for today. Click Check In to record your shift start.'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!isCheckedIn && !isCheckedOut && (
            <Button variant="white" size="lg" onClick={() => punchIn(empId, emp?.location)}>
              <LogIn className="h-4 w-4" />
              Check In Now
            </Button>
          )}
          {isCheckedIn && (
            <Button variant="white" size="lg" onClick={() => punchOut(empId)}>
              <LogOut className="h-4 w-4" />
              Check Out
            </Button>
          )}
          {isCheckedOut && (
            <Badge tone="green" dot>
              Shift Logged ({todayPunch.workedHours}h)
            </Badge>
          )}
          <Link to="/leave">
            <Button variant="glass" size="lg">
              <CalendarOff className="h-4 w-4" />
              Apply Leave
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Remaining Leave Balance"
          value={`${leaveBalance.balance.CL + leaveBalance.balance.SL + leaveBalance.balance.EL} days`}
          subtext={`CL ${leaveBalance.balance.CL} · SL ${leaveBalance.balance.SL} · EL ${leaveBalance.balance.EL}`}
          icon={CalendarOff}
          tone="teal"
          to="/leave"
        />
        <StatCard
          label={`Attendance (${state.month})`}
          value={formatPercent(monthAtt.attendancePct)}
          subtext={`${monthAtt.present} present · ${monthAtt.late} late · ${monthAtt.absent} absent`}
          icon={Clock}
          tone={monthAtt.belowTarget ? 'amber' : 'green'}
          to="/attendance"
        />
        <StatCard
          label={`Net Pay (${state.month})`}
          value={myPayroll ? formatCurrency(myPayroll.netPay) : '-'}
          subtext={myPayroll ? `Earned gross ${formatCurrency(myPayroll.earnedGross)}` : 'No payroll row'}
          icon={IndianRupee}
          tone="navy"
          to="/payroll"
        />
        <StatCard
          label="Next Company Holiday"
          value={nextHoliday ? formatDate(nextHoliday.date) : 'None'}
          subtext={nextHoliday ? `${nextHoliday.name} · ${nextHoliday.location}` : 'No upcoming holiday'}
          icon={Calendar}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-12 gap-5">
        <Card
          className="col-span-6"
          title="My Leave Requests"
          subtitle="Recent leave applications & approval status"
          action={
            <Link to="/leave" className="text-xs font-semibold text-[#0F8B8D] hover:underline">
              View all / Apply
            </Link>
          }
        >
          {myLeaves.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No leave requests submitted yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {myLeaves.map((l) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {l.type} · {formatDate(l.from)} to {formatDate(l.to)}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{l.reason}</div>
                  </div>
                  <Badge
                    tone={
                      l.status === 'Approved'
                        ? 'green'
                        : l.status === 'Rejected'
                        ? 'red'
                        : 'amber'
                    }
                    dot
                  >
                    {l.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card
          className="col-span-6"
          title="Company Announcements & Holidays"
          subtitle={`Broadcasts across ${company.name}`}
          action={<Sparkles className="h-4 w-4 text-[#0F8B8D]" />}
        >
          <div className="space-y-3">
            {(company.announcements || []).map((ann) => (
              <div
                key={ann.id}
                className="rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 p-3.5"
              >
                <div className="flex items-center gap-2">
                  <Megaphone className="h-3.5 w-3.5 text-[#0F8B8D] shrink-0" />
                  <div className="text-sm font-semibold text-slate-900 dark:text-white">
                    {ann.title}
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{ann.body}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </motion.div>
  );
}
