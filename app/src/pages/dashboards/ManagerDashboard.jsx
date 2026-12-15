import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  CalendarCheck,
  CalendarOff,
  Check,
  Clock,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useHrms } from '../../context/HrmsContext.jsx';
import { Badge, Button, Card, StatCard } from '../../components/ui/index.js';
import {
  canApproveRequest,
  computeTodaySnapshot,
  getTeamSubtreeIds,
} from '../../lib/v2Rules.js';
import { TODAY_DAY_INDEX, TODAY_ISO, TODAY_MONTH } from '../../data/demoCompanies.js';
import { formatDate } from '../../lib/formatters.js';

export function ManagerDashboard() {
  const { session, company, dispatch } = useHrms();

  const teamIds = useMemo(
    () => new Set(getTeamSubtreeIds(company.employees, session?.empId)),
    [company.employees, session?.empId]
  );

  const teamEmployees = useMemo(
    () => company.employees.filter((e) => teamIds.has(e.id)),
    [company.employees, teamIds]
  );

  const teamToday = useMemo(
    () =>
      computeTodaySnapshot(
        teamEmployees,
        company.attendanceByMonth?.[TODAY_MONTH] || {},
        TODAY_DAY_INDEX,
        company.punchesByDate?.[TODAY_ISO] || {}
      ),
    [teamEmployees, company]
  );

  const teamPendingLeaves = useMemo(
    () =>
      company.leaves.filter(
        (l) =>
          teamIds.has(l.empId) &&
          (l.status === 'Pending' || l.status === 'Pending_Manager')
      ),
    [company.leaves, teamIds]
  );

  const teamPendingRegs = useMemo(
    () =>
      (company.regularizations || []).filter(
        (r) => teamIds.has(r.empId) && r.status === 'Pending'
      ),
    [company.regularizations, teamIds]
  );

  const empMap = useMemo(() => {
    const m = {};
    for (const e of teamEmployees) m[e.id] = e;
    return m;
  }, [teamEmployees]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      className="space-y-6"
    >
      <div className="rounded-2xl bg-gradient-to-r from-[#172C48] via-[#1F3A5F] to-[#0F8B8D] p-6 text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Badge tone="amber" dot>
            Manager Workspace · {formatDate(TODAY_ISO)}
          </Badge>
          <h2 className="text-xl font-bold tracking-tight">
            {session?.name}&apos;s Team ({teamEmployees.length} direct &amp; indirect reports)
          </h2>
          <p className="text-xs text-slate-200/90">
            {teamToday.present + teamToday.late} checked in today, {teamToday.onLeave} on leave, and{' '}
            {teamPendingLeaves.length + teamPendingRegs.length} team approval(s) waiting for your decision.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Link to="/attendance">
            <Button variant="glass" size="sm">
              <CalendarCheck className="h-3.5 w-3.5" />
              Team Attendance
            </Button>
          </Link>
          <Link to="/leave">
            <Button variant="white" size="sm">
              <CalendarOff className="h-3.5 w-3.5" />
              Leave &amp; Approvals
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="My Team Size"
          value={teamEmployees.length}
          subtext="Direct & indirect reports"
          icon={Users}
          tone="navy"
          to="/employees"
        />
        <StatCard
          label="Present Today"
          value={teamToday.present}
          subtext={`${teamToday.late} late check-in(s)`}
          icon={UserCheck}
          tone="green"
          to="/attendance"
        />
        <StatCard
          label="On Leave Today"
          value={teamToday.onLeave}
          subtext={`${teamToday.absent} absent`}
          icon={CalendarOff}
          tone="teal"
          to="/leave"
        />
        <StatCard
          label="Pending Approvals"
          value={teamPendingLeaves.length + teamPendingRegs.length}
          subtext={`${teamPendingLeaves.length} leave · ${teamPendingRegs.length} regularization`}
          icon={AlertCircle}
          tone="amber"
          to="/leave"
        />
      </div>

      <div className="grid grid-cols-12 gap-5">
        <Card
          className="col-span-6"
          title="Team Today Board"
          subtitle={`Live check-in status for ${formatDate(TODAY_ISO)}`}
        >
          <div className="space-y-2">
            {teamEmployees.map((emp) => {
              const punch = company.punchesByDate?.[TODAY_ISO]?.[emp.id];
              const code = company.attendanceByMonth?.[TODAY_MONTH]?.[emp.id]?.[TODAY_DAY_INDEX];
              const label = punch?.checkInAt
                ? `In ${punch.checkInAt.slice(11, 16)}${punch.isLate ? ' (Late)' : ''}`
                : code === 'CL' || code === 'SL' || code === 'EL'
                ? `On Leave (${code})`
                : code === 'A'
                ? 'Absent'
                : 'Not Checked In';
              const tone =
                punch?.checkInAt && !punch.isLate
                  ? 'green'
                  : punch?.isLate
                  ? 'amber'
                  : code === 'A'
                  ? 'red'
                  : code === 'CL' || code === 'SL' || code === 'EL'
                  ? 'teal'
                  : 'grey';

              return (
                <div
                  key={emp.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">
                      {emp.name}{' '}
                      <span className="font-mono text-xs text-slate-400">({emp.id})</span>
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {emp.designation}
                    </div>
                  </div>
                  <Badge tone={tone} dot>
                    {label}
                  </Badge>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          className="col-span-6"
          title="Team Approvals Inbox"
          subtitle="Manager approval forwards leave to HR Admin (self-approval blocked)"
        >
          {teamPendingLeaves.length === 0 && teamPendingRegs.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending requests from your team!
            </div>
          ) : (
            <div className="space-y-2.5">
              {teamPendingLeaves.map((req) => {
                const allowed = canApproveRequest(session?.empId, req.empId);
                return (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge tone="teal">{req.type}</Badge>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {empMap[req.empId]?.name || req.empId}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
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

              {teamPendingRegs.map((reg) => {
                const allowed = canApproveRequest(session?.empId, reg.empId);
                return (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge tone="amber">
                          <Clock className="h-3 w-3" />
                          {reg.currentCode} → {reg.proposedCode}
                        </Badge>
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                          {reg.name}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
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
    </motion.div>
  );
}
