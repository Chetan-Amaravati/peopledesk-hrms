import React, { useEffect, useMemo, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  CalendarCheck,
  Check,
  Clock,
  Coffee,
  FileWarning,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Radio,
  Search,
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
  ATTENDANCE_CODES,
  ATTENDANCE_LABELS,
  extractDiscrepancies,
  getMonthDays,
  summarizeAllAttendance,
} from '../lib/attendance.js';
import {
  canApproveRequest,
  computeTodaySnapshot,
  getTeamSubtreeIds,
  isPayrollMonthLocked,
} from '../lib/v2Rules.js';
import {
  buildAttendanceCalendarEvents,
  buildLiveWhoIsInBoard,
  calculateTotalBreakMinutes,
  formatMonthTitle,
} from '../lib/attendanceCalendar.js';
import { TODAY_DAY_INDEX, TODAY_ISO, TODAY_MONTH } from '../data/demoCompanies.js';
import { formatDate, formatPercent } from '../lib/formatters.js';

const CODE_STYLES = {
  P: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  LP: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  A: 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60',
  WO: 'bg-slate-200/80 text-slate-600 border-slate-300 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  CL: 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100 dark:bg-teal-950/40 dark:text-teal-300 dark:border-teal-800/60',
  SL: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60',
  EL: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950/40 dark:text-indigo-300 dark:border-indigo-800/60',
  NJ: 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-500 dark:border-slate-800',
};

const BOARD_STATUS_TONE = {
  'Checked In': 'green',
  'Checked Out': 'navy',
  Late: 'amber',
  'On Break': 'teal',
  'On Leave': 'teal',
  Absent: 'red',
  Pending: 'grey',
};

const REGULARIZE_TARGET_CODES = ['P', 'CL', 'SL', 'EL'];

export function AttendancePage() {
  const { session, company, state, dispatch, punchIn, punchOut, toggleBreak, showToast } = useHrms();
  const [activeTab, setActiveTab] = useState('who-is-in');
  const [deptFilter, setDeptFilter] = useState('All');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [highlightCode, setHighlightCode] = useState(null);
  const [boardFilter, setBoardFilter] = useState('All');
  const [boardSearch, setBoardSearch] = useState('');
  const [locationConsent, setLocationConsent] = useState(true);
  const [calendarEmpId, setCalendarEmpId] = useState(session?.empId || state.employees[0]?.id || '');

  const [editingCell, setEditingCell] = useState(null);
  const [discCodeFilter, setDiscCodeFilter] = useState('All');
  const [regModalItem, setRegModalItem] = useState(null);
  const [proposedCode, setProposedCode] = useState('P');
  const [regReason, setRegReason] = useState('');
  const [regError, setRegError] = useState('');

  const isHrAdmin = session?.role === 'hr_admin';
  const isManager = session?.role === 'manager';
  const isEmployee = session?.role === 'employee';
  const monthLocked = isPayrollMonthLocked(state.payrollRuns, state.month);

  useEffect(() => {
    if (!editingCell) return;
    const closeOnEscape = (e) => {
      if (e.key === 'Escape') setEditingCell(null);
    };
    const closeOnClick = () => setEditingCell(null);
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('click', closeOnClick);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('click', closeOnClick);
    };
  }, [editingCell]);

  const monthDays = useMemo(() => getMonthDays(state.month), [state.month]);

  const scopedEmployees = useMemo(() => {
    if (isEmployee) {
      return state.employees.filter((e) => e.id === session.empId);
    }
    if (isManager) {
      const ids = new Set([session.empId, ...getTeamSubtreeIds(state.employees, session.empId)]);
      return state.employees.filter((e) => ids.has(e.id));
    }
    return state.employees;
  }, [state.employees, isEmployee, isManager, session?.empId]);

  useEffect(() => {
    if (!calendarEmpId || !scopedEmployees.some((e) => e.id === calendarEmpId)) {
      setCalendarEmpId(scopedEmployees[0]?.id || session?.empId || '');
    }
  }, [scopedEmployees, calendarEmpId, session?.empId]);

  // Logged-in user's live today punch & shift
  const myEmployee = useMemo(
    () => state.employees.find((e) => e.id === session?.empId) || null,
    [state.employees, session?.empId]
  );
  const myShift = useMemo(
    () =>
      (company.shifts || []).find((s) => s.id === myEmployee?.shiftId) ||
      company.shifts?.[0] || { name: 'General Shift', start: '09:30', end: '18:30', graceMins: 15 },
    [company.shifts, myEmployee]
  );
  const myPunch = company.punchesByDate?.[TODAY_ISO]?.[session?.empId] || null;
  const myOpenBreak = useMemo(
    () => (myPunch?.breaks || []).find((b) => b.startAt && !b.endAt) || null,
    [myPunch]
  );
  const myBreakMins = useMemo(
    () => calculateTotalBreakMinutes(myPunch?.breaks || []),
    [myPunch]
  );

  const todaySnap = useMemo(
    () =>
      computeTodaySnapshot(
        scopedEmployees,
        company.attendanceByMonth?.[TODAY_MONTH] || {},
        TODAY_DAY_INDEX,
        company.punchesByDate?.[TODAY_ISO] || {}
      ),
    [scopedEmployees, company]
  );

  const whoIsInBoard = useMemo(
    () =>
      buildLiveWhoIsInBoard({
        employees: scopedEmployees,
        punchesToday: company.punchesByDate?.[TODAY_ISO] || {},
        monthAttendanceMap: company.attendanceByMonth?.[TODAY_MONTH] || {},
        dayIndex: TODAY_DAY_INDEX,
        shifts: company.shifts || [],
      }),
    [scopedEmployees, company]
  );

  const filteredBoardEntries = useMemo(() => {
    const q = boardSearch.trim().toLowerCase();
    return whoIsInBoard.entries.filter((entry) => {
      const matchDept = deptFilter === 'All' || entry.department === deptFilter;
      const matchStatus = boardFilter === 'All' || entry.boardStatus === boardFilter;
      const matchSearch =
        !q ||
        entry.empId.toLowerCase().includes(q) ||
        entry.name.toLowerCase().includes(q) ||
        entry.designation.toLowerCase().includes(q);
      return matchDept && matchStatus && matchSearch;
    });
  }, [whoIsInBoard.entries, deptFilter, boardFilter, boardSearch]);

  const attendanceReport = useMemo(
    () => summarizeAllAttendance(scopedEmployees, state.attendance, state.settings),
    [scopedEmployees, state.attendance, state.settings]
  );

  const departments = useMemo(() => {
    const depts = new Set(scopedEmployees.map((e) => e.department));
    return ['All', ...Array.from(depts)];
  }, [scopedEmployees]);

  const filteredEmployees = useMemo(() => {
    return scopedEmployees.filter((emp) => {
      const matchesDept = deptFilter === 'All' || emp.department === deptFilter;
      if (!matchesDept) return false;
      if (!flaggedOnly) return true;
      const summary = attendanceReport.byEmployee[emp.id];
      return summary && (summary.flags.length > 0 || summary.belowTarget);
    });
  }, [scopedEmployees, deptFilter, flaggedOnly, attendanceReport]);

  const scopedEmpIdSet = useMemo(
    () => new Set(scopedEmployees.map((e) => e.id)),
    [scopedEmployees]
  );

  const discrepancies = useMemo(() => {
    const all = extractDiscrepancies(scopedEmployees, state.attendance, state.month);
    return all.filter((d) => {
      const matchesDept = deptFilter === 'All' || d.department === deptFilter;
      const matchesCode = discCodeFilter === 'All' || d.code === discCodeFilter;
      return matchesDept && matchesCode;
    });
  }, [scopedEmployees, state.attendance, state.month, deptFilter, discCodeFilter]);

  const scopedRegularizations = useMemo(
    () => (state.regularizations || []).filter((r) => scopedEmpIdSet.has(r.empId)),
    [state.regularizations, scopedEmpIdSet]
  );

  const pendingRegCount = scopedRegularizations.filter((r) => r.status === 'Pending').length;

  const calendarEmployee = useMemo(
    () => scopedEmployees.find((e) => e.id === calendarEmpId) || scopedEmployees[0] || null,
    [scopedEmployees, calendarEmpId]
  );

  const calendarEvents = useMemo(
    () =>
      buildAttendanceCalendarEvents({
        employee: calendarEmployee,
        monthStr: state.month,
        monthAttendanceRow: state.attendance?.[calendarEmployee?.id] || [],
        punchesByDate: company.punchesByDate || {},
        holidays: company.holidays || [],
      }),
    [calendarEmployee, state.month, state.attendance, company.punchesByDate, company.holidays]
  );

  const openRegularizeModal = (item) => {
    if (isPayrollMonthLocked(state.payrollRuns, item.isoDate?.slice(0, 7) || state.month)) {
      showToast(`Payroll for ${state.month} is locked — regularizations blocked.`, 'error');
      return;
    }
    setRegModalItem(item);
    setProposedCode('P');
    setRegReason('');
    setRegError('');
  };

  const handleCreateRegularization = (e) => {
    e.preventDefault();
    if (!regReason.trim()) {
      setRegError('Please provide a reason for regularizing this entry.');
      return;
    }

    dispatch({
      type: 'ADD_REGULARIZATION',
      payload: {
        id: `REG-${Date.now().toString().slice(-5)}`,
        empId: regModalItem.empId,
        name: regModalItem.name,
        department: regModalItem.department,
        day: regModalItem.day,
        isoDate: regModalItem.isoDate,
        currentCode: regModalItem.code,
        proposedCode,
        reason: regReason.trim(),
        status: 'Pending',
      },
    });
    showToast(`Submitted regularization request for ${regModalItem.name}.`, 'success');
    setRegModalItem(null);
  };

  const discrepancyColumns = [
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
          <div className="font-medium text-slate-900 dark:text-white">{row.name}</div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'isoDate',
      label: 'Date',
      render: (row) => (
        <span className="font-medium text-slate-800 dark:text-slate-200">
          {formatDate(row.isoDate)}{' '}
          <span className="text-xs text-slate-400">({row.weekday})</span>
        </span>
      ),
    },
    {
      key: 'code',
      label: 'Marked Code',
      render: (row) => (
        <Badge tone={row.code === 'A' ? 'red' : 'amber'} dot>
          {row.code} — {ATTENDANCE_LABELS[row.code]}
        </Badge>
      ),
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (row) => (
        <Button
          size="sm"
          variant="secondary"
          disabled={monthLocked}
          onClick={() => openRegularizeModal(row)}
        >
          {monthLocked ? 'Month Locked' : 'Raise Regularization'}
        </Button>
      ),
    },
  ];

  const regColumns = [
    {
      key: 'empId',
      label: 'Employee',
      render: (row) => (
        <div>
          <div className="font-medium text-slate-900 dark:text-white">
            {row.name} ({row.empId})
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'isoDate',
      label: 'Date',
      render: (row) => formatDate(row.isoDate),
    },
    {
      key: 'change',
      label: 'Change',
      render: (row) => (
        <span className="text-xs font-medium inline-flex items-center gap-1.5">
          <Badge tone={row.currentCode === 'A' ? 'red' : 'amber'}>{row.currentCode}</Badge>
          <span className="text-slate-400">→</span>
          <Badge tone="teal">{row.proposedCode}</Badge>
        </span>
      ),
    },
    { key: 'reason', label: 'Reason' },
    {
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge
          dot
          tone={
            row.status === 'Approved' ? 'green' : row.status === 'Rejected' ? 'red' : 'amber'
          }
        >
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Decision',
      align: 'right',
      render: (row) => {
        const regLocked = isPayrollMonthLocked(
          state.payrollRuns,
          row.isoDate?.slice(0, 7) || state.month
        );
        const canDecide =
          row.status === 'Pending' &&
          !isEmployee &&
          !regLocked &&
          canApproveRequest(session?.empId, row.empId);

        if (row.status !== 'Pending') {
          return <span className="text-xs text-slate-400">Closed</span>;
        }
        if (regLocked) {
          return <Badge tone="amber">Locked</Badge>;
        }
        if (!canDecide) {
          return (
            <span className="text-xs text-slate-400">
              {row.empId === session?.empId ? 'Self-approval blocked' : 'Awaiting Manager/HR'}
            </span>
          );
        }
        return (
          <div className="flex items-center justify-end gap-1.5">
            <Button
              size="sm"
              variant="primary"
              onClick={() =>
                dispatch({
                  type: 'RESOLVE_REGULARIZATION',
                  payload: { id: row.id, decision: 'Approved' },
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
                  type: 'RESOLVE_REGULARIZATION',
                  payload: { id: row.id, decision: 'Rejected' },
                })
              }
            >
              <X className="h-3.5 w-3.5" />
              Reject
            </Button>
          </div>
        );
      },
    },
  ];

  const boardColumns = [
    {
      key: 'empId',
      label: 'Employee',
      render: (row) => (
        <div>
          <div className="font-semibold text-slate-900 dark:text-white">
            {row.name} <span className="font-mono text-[11px] text-slate-400">({row.empId})</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {row.designation} · {row.department}
          </div>
        </div>
      ),
    },
    {
      key: 'shift',
      label: 'Shift Rule',
      render: (row) => (
        <span className="text-xs text-slate-600 dark:text-slate-300">
          {row.shift.name} ({row.shift.start}–{row.shift.end})
        </span>
      ),
    },
    {
      key: 'checkInTime',
      label: 'Check In',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.checkInTime || '—'}
        </span>
      ),
    },
    {
      key: 'break',
      label: 'Break',
      render: (row) =>
        row.onBreak ? (
          <Badge tone="teal" dot>
            On Break ({row.breakStartTime})
          </Badge>
        ) : row.totalBreakMins > 0 ? (
          <span className="text-xs text-slate-600 dark:text-slate-300">{row.totalBreakMins}m</span>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'checkOutTime',
      label: 'Check Out',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 dark:text-slate-300">
          {row.checkOutTime || '—'}
        </span>
      ),
    },
    {
      key: 'workedHours',
      label: 'Hours',
      align: 'right',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200">
          {row.workedHours > 0 ? `${row.workedHours}h` : '—'}
        </span>
      ),
    },
    {
      key: 'location',
      label: 'Location',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-300">
          <MapPin className="h-3 w-3 text-slate-400" />
          {row.location}
        </span>
      ),
    },
    {
      key: 'boardStatus',
      label: 'Live Status',
      align: 'right',
      render: (row) => (
        <Badge tone={BOARD_STATUS_TONE[row.boardStatus] || 'grey'} dot>
          {row.boardStatus}
        </Badge>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Live Check-In / Break / Check-Out Action Bar */}
      <div className="rounded-2xl bg-gradient-to-r from-[#172C48] via-[#1F3A5F] to-[#0E7476] px-6 py-4 text-white shadow-md flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs font-medium text-teal-200/95 flex items-center gap-2">
            <Radio className="h-3.5 w-3.5 text-emerald-400 animate-pulse" />
            <span>
              Live Time Clock · {formatDate(TODAY_ISO)} · {myShift.name} ({myShift.start}–{myShift.end}, +{myShift.graceMins}m grace)
            </span>
          </div>
          <div className="text-base font-bold tracking-tight">
            {session?.name} —{' '}
            {!myPunch?.checkInAt
              ? 'Not Checked In Yet'
              : myPunch.checkOutAt
              ? `Shift Completed (${myPunch.workedHours}h net · ${myBreakMins}m break)`
              : myOpenBreak
              ? `On Break since ${myOpenBreak.startAt.slice(11, 16)}`
              : `Checked In at ${myPunch.checkInAt.slice(11, 16)} (${myPunch.isLate ? 'Late Mark' : 'On Time'})`}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {!myPunch?.checkInAt && (
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-1.5 text-xs text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={locationConsent}
                onChange={(e) => setLocationConsent(e.target.checked)}
                className="rounded border-white/30 text-teal-400 focus:ring-teal-400"
              />
              <MapPin className="h-3.5 w-3.5 text-teal-200" />
              Location consent ({myEmployee?.location || company.city?.split(',')[0] || 'Office'})
            </label>
          )}

          {!myPunch?.checkInAt ? (
            <Button
              variant="white"
              size="md"
              onClick={() =>
                punchIn(
                  session.empId,
                  locationConsent
                    ? `${myEmployee?.location || 'Office'} (Consented)`
                    : 'Remote (Consent Declined)'
                )
              }
            >
              <LogIn className="h-4 w-4" />
              Check In Now
            </Button>
          ) : !myPunch.checkOutAt ? (
            <>
              <Button variant="glass" size="md" onClick={() => toggleBreak(session.empId)}>
                <Coffee className="h-4 w-4" />
                {myOpenBreak ? 'Resume Work' : 'Start Break'}
              </Button>
              <Button variant="white" size="md" onClick={() => punchOut(session.empId)}>
                <LogOut className="h-4 w-4" />
                Check Out
              </Button>
            </>
          ) : (
            <Badge tone="green" dot>
              Clocked Out · {myPunch.workedHours}h
            </Badge>
          )}
        </div>
      </div>

      {/* Month Lock Warning Banner */}
      {monthLocked && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/90 dark:bg-amber-950/35 px-4 py-3 text-xs font-medium text-amber-800 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            Payroll for <strong>{formatMonthTitle(state.month)}</strong> is <strong>{state.payrollStatus}</strong> and locked. Historical attendance cells and regularizations cannot be modified.
          </span>
        </div>
      )}

      {/* Top KPI Row */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Checked In Today"
          value={`${todaySnap.present + todaySnap.late} / ${todaySnap.totalActive}`}
          subtext={`${whoIsInBoard.summary.onBreak} on break · ${todaySnap.late} late`}
          icon={Users}
          tone="green"
        />
        <StatCard
          label={`Avg Attendance (${state.month})`}
          value={formatPercent(attendanceReport.companyAvgAttendancePct)}
          subtext={`Target: ${(state.settings.attendanceTarget * 100).toFixed(0)}%`}
          icon={CalendarCheck}
          tone="teal"
        />
        <StatCard
          label="Pending Regularizations"
          value={pendingRegCount}
          subtext={`${discrepancies.length} A/LP flags in ${state.month}`}
          icon={AlertTriangle}
          tone="amber"
        />
        <StatCard
          label="Cycle Lock Status"
          value={state.payrollStatus}
          subtext={monthLocked ? `${state.month} edits blocked` : `${state.month} editable`}
          icon={monthLocked ? Lock : FileWarning}
          tone={monthLocked ? 'red' : 'navy'}
        />
      </div>

      {/* Tabs & Filter Bar */}
      <Card bodyClassName="py-3 px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'who-is-in', label: 'Who Is In Today', count: whoIsInBoard.summary.inOffice },
              { id: 'register', label: 'Monthly Register', count: filteredEmployees.length },
              { id: 'calendar', label: 'Calendar View' },
              { id: 'discrepancies', label: 'Regularizations', count: pendingRegCount },
            ]}
          />

          <div className="flex items-center gap-2.5">
            {!isEmployee && activeTab !== 'calendar' && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter attendance by department"
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Departments' : d}
                  </option>
                ))}
              </select>
            )}

            {activeTab === 'register' && !isEmployee && (
              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={flaggedOnly}
                  onChange={(e) => setFlaggedOnly(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F8B8D] focus:ring-[#0F8B8D]"
                />
                Flagged only
              </label>
            )}
          </div>
        </div>
      </Card>

      {/* TAB 1: LIVE WHO IS IN BOARD */}
      {activeTab === 'who-is-in' && (
        <Card
          title="Live Who Is In Board"
          subtitle={`Synced in real time across open tabs via BroadcastChannel · ${formatDate(TODAY_ISO)}`}
          action={
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={boardSearch}
                  onChange={(e) => setBoardSearch(e.target.value)}
                  placeholder="Search staff..."
                  aria-label="Search live board"
                  className="pl-8 pr-2.5 py-1.5 w-44 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                />
              </div>
              <select
                value={boardFilter}
                onChange={(e) => setBoardFilter(e.target.value)}
                aria-label="Filter live status"
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                <option value="All">All Statuses ({whoIsInBoard.summary.total})</option>
                <option value="Checked In">Checked In ({whoIsInBoard.summary.inOffice})</option>
                <option value="On Break">On Break ({whoIsInBoard.summary.onBreak})</option>
                <option value="Late">Late ({whoIsInBoard.summary.late})</option>
                <option value="Checked Out">Checked Out ({whoIsInBoard.summary.checkedOut})</option>
                <option value="On Leave">On Leave ({whoIsInBoard.summary.onLeave})</option>
                <option value="Absent">Absent</option>
                <option value="Pending">Pending Check-In</option>
              </select>
            </div>
          }
          bodyClassName="p-0"
        >
          <Table
            compact
            columns={boardColumns}
            data={filteredBoardEntries}
            keyField="empId"
            emptyMessage="No employees match the selected live status filters."
          />
        </Card>
      )}

      {/* TAB 2: MONTHLY REGISTER */}
      {activeTab === 'register' && (
        <Card
          title={`${formatMonthTitle(state.month)} Attendance Register`}
          subtitle={
            monthLocked
              ? `${state.payrollStatus} cycle — read-only snapshot`
              : isHrAdmin
              ? 'Click any day cell to edit its code, or click a legend pill to highlight days.'
              : 'View monthly attendance records and policy flags.'
          }
          action={
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {ATTENDANCE_CODES.map((code) => {
                const isSelected = highlightCode === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setHighlightCode(isSelected ? null : code)}
                    title={`Highlight ${ATTENDANCE_LABELS[code]} cells`}
                    className={`inline-flex items-center rounded-lg border px-2 py-1 font-semibold transition-all cursor-pointer ${
                      CODE_STYLES[code]
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#1F3A5F] dark:ring-teal-400 scale-105 shadow-xs'
                        : highlightCode
                        ? 'opacity-45 hover:opacity-100'
                        : ''
                    }`}
                  >
                    {code}: {ATTENDANCE_LABELS[code]}
                  </button>
                );
              })}
            </div>
          }
          bodyClassName="p-0"
        >
          <div className="overflow-x-auto rounded-b-2xl">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/90 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                  <th className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-left font-semibold text-slate-700 dark:text-slate-200 min-w-[76px] border-r border-slate-200 dark:border-slate-700">
                    Emp ID
                  </th>
                  <th className="sticky left-[76px] z-20 bg-slate-50 dark:bg-slate-800 px-3 py-2.5 text-left font-semibold text-slate-700 dark:text-slate-200 min-w-[165px] border-r border-slate-300 dark:border-slate-700 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                    Employee
                  </th>
                  {monthDays.map((d) => (
                    <th
                      key={d.day}
                      className={`px-1 py-2 text-center font-medium min-w-[36px] border-r border-slate-100 dark:border-slate-800 ${
                        d.isSunday
                          ? 'bg-slate-200/70 dark:bg-slate-700/60 text-slate-600 dark:text-slate-300'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <div className="font-semibold">{d.day}</div>
                      <div className="text-[10px] font-normal">{d.weekday}</div>
                    </th>
                  ))}
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 border-l border-slate-300 dark:border-slate-700 whitespace-nowrap">
                    Work
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Pres
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Late
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Abs
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Leave
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Att %
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                    Pres %
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700 dark:text-slate-200 min-w-[165px]">
                    Flags
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-900">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={42} className="px-4 py-10 text-center text-sm text-slate-500">
                      No employees match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const rowCodes = state.attendance[emp.id] || [];
                    const summary = attendanceReport.byEmployee[emp.id];

                    return (
                      <tr key={emp.id} className="group hover:bg-teal-50/35 dark:hover:bg-teal-950/20 transition-colors">
                        <td className="sticky left-0 z-10 bg-white dark:bg-slate-900 group-hover:bg-teal-50/40 dark:group-hover:bg-slate-800 px-3 py-2 font-mono font-semibold text-[#1F3A5F] dark:text-teal-300 border-r border-slate-200 dark:border-slate-700 whitespace-nowrap transition-colors">
                          {emp.id}
                        </td>
                        <td className="sticky left-[76px] z-10 bg-white dark:bg-slate-900 group-hover:bg-teal-50/40 dark:group-hover:bg-slate-800 px-3 py-2 border-r border-slate-300 dark:border-slate-700 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap transition-colors">
                          <div className="font-semibold text-slate-900 dark:text-white">{emp.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">{emp.department}</div>
                        </td>

                        {monthDays.map((d, idx) => {
                          const rawVal = rowCodes[idx];
                          const code = rawVal || (d.isSunday ? 'WO' : state.month === TODAY_MONTH && d.iso > TODAY_ISO ? '' : 'P');
                          const isEditing =
                            editingCell?.empId === emp.id && editingCell?.dayIndex === idx;
                          const dimmed = highlightCode && highlightCode !== code;
                          const emphasized = highlightCode && highlightCode === code;

                          if (!code) {
                            return (
                              <td
                                key={d.day}
                                className="p-1 text-center border-r border-slate-100 dark:border-slate-800 text-slate-300 dark:text-slate-600"
                              >
                                —
                              </td>
                            );
                          }

                          return (
                            <td
                              key={d.day}
                              className={`relative p-1 text-center border-r border-slate-100 dark:border-slate-800 ${
                                d.isSunday ? 'bg-slate-100/80 dark:bg-slate-800/40' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isHrAdmin) return;
                                  if (monthLocked) {
                                    showToast(`Payroll for ${state.month} is locked — attendance edits blocked.`, 'error');
                                    return;
                                  }
                                  setEditingCell(
                                    isEditing ? null : { empId: emp.id, dayIndex: idx }
                                  );
                                }}
                                title={`${emp.name} · ${formatDate(d.iso)}: ${ATTENDANCE_LABELS[code] || code}`}
                                className={`w-7.5 h-6.5 rounded-md border text-[11px] font-semibold transition-all duration-150 ${
                                  isHrAdmin ? 'cursor-pointer' : 'cursor-default'
                                } focus:outline-none focus:ring-2 focus:ring-[#0F8B8D] ${
                                  CODE_STYLES[code] || CODE_STYLES.P
                                } ${dimmed ? 'opacity-25' : ''} ${
                                  emphasized ? 'ring-2 ring-[#1F3A5F] scale-110 shadow-xs' : isHrAdmin ? 'hover:scale-105' : ''
                                }`}
                              >
                                {code}
                              </button>

                              {isEditing && isHrAdmin && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="animate-modal-pop absolute left-0 top-8 z-40 w-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 shadow-2xl text-left"
                                >
                                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                    Day {d.day} ({d.weekday})
                                  </div>
                                  {ATTENDANCE_CODES.map((opt) => (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => {
                                        dispatch({
                                          type: 'SET_ATTENDANCE_CELL',
                                          payload: {
                                            empId: emp.id,
                                            dayIndex: idx,
                                            newCode: opt,
                                          },
                                        });
                                        setEditingCell(null);
                                      }}
                                      className={`w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                                        opt === code ? 'font-bold text-[#0F8B8D] bg-teal-50/60 dark:bg-teal-950/40' : 'text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      <span>{opt}</span>
                                      <span className="text-[10px] text-slate-400">
                                        {ATTENDANCE_LABELS[opt]}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              )}
                            </td>
                          );
                        })}

                        <td className="px-2.5 py-2 text-right tabular-nums border-l border-slate-300 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-200">
                          {summary.workingDays}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-700 dark:text-slate-200">
                          {summary.present}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          <span className={summary.late >= state.settings.lateFlagAt ? 'font-bold text-amber-600 dark:text-amber-400' : 'text-slate-700 dark:text-slate-200'}>
                            {summary.late}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          <span className={summary.absent >= state.settings.absenteeismFlagAt ? 'font-bold text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-200'}>
                            {summary.absent}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-700 dark:text-slate-200">
                          {summary.leave}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right tabular-nums font-bold ${
                            summary.belowTarget ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {formatPercent(summary.attendancePct)}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-600 dark:text-slate-400">
                          {formatPercent(summary.presentPct)}
                        </td>
                        <td className="px-3 py-2">
                          {summary.flags.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              {summary.flags.map((flag) => (
                                <Badge
                                  key={flag}
                                  dot
                                  tone={flag === 'High absenteeism' ? 'red' : 'amber'}
                                >
                                  {flag}
                                </Badge>
                              ))}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* TAB 3: CALENDAR VIEW (FULLCALENDAR) */}
      {activeTab === 'calendar' && (
        <Card
          title="Attendance Calendar"
          subtitle="Month & week view synced with shifts, live check-in/out hours, leaves & holidays. Click an Absent/Late day to raise a regularization."
          action={
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-[#0F8B8D]" />
              <select
                value={calendarEmpId}
                onChange={(e) => setCalendarEmpId(e.target.value)}
                aria-label="Select employee for attendance calendar"
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {scopedEmployees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.id}) — {emp.department}
                  </option>
                ))}
              </select>
            </div>
          }
        >
          <div className="peopledesk-fc">
            <FullCalendar
              key={`${state.month}-${calendarEmployee?.id}`}
              plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
              initialView="dayGridMonth"
              initialDate={`${state.month}-01`}
              headerToolbar={{
                left: 'prev,next today',
                center: 'title',
                right: 'dayGridMonth,timeGridWeek',
              }}
              height="auto"
              events={calendarEvents}
              eventClick={(info) => {
                const props = info.event.extendedProps;
                if (props?.kind === 'attendance' && (props.code === 'A' || props.code === 'LP')) {
                  openRegularizeModal({
                    empId: props.empId,
                    name: props.name,
                    department: props.department,
                    day: props.day,
                    isoDate: props.isoDate,
                    weekday: props.weekday,
                    code: props.code,
                  });
                }
              }}
            />
          </div>
        </Card>
      )}

      {/* TAB 4: REGULARIZATIONS & DISCREPANCIES */}
      {activeTab === 'discrepancies' && (
        <div className="space-y-5">
          <Card
            title={`Attendance Discrepancies (${formatMonthTitle(state.month)})`}
            subtitle="Review Absent (A) and Late Present (LP) records and submit a regularization request."
            action={
              <select
                value={discCodeFilter}
                onChange={(e) => setDiscCodeFilter(e.target.value)}
                aria-label="Filter discrepancy code"
                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                <option value="All">All Discrepancies (A + LP)</option>
                <option value="A">Absent (A) only</option>
                <option value="LP">Late Present (LP) only</option>
              </select>
            }
          >
            <Table
              columns={discrepancyColumns}
              data={discrepancies}
              keyField="key"
              emptyMessage="No Absent or Late discrepancies found for the selected filter."
            />
          </Card>

          <Card
            title="Regularization Requests"
            subtitle="Approving updates the monthly attendance register and records an immutable audit entry (self-approval blocked)."
            action={<Badge tone="navy">{scopedRegularizations.length} requests</Badge>}
          >
            <Table
              columns={regColumns}
              data={scopedRegularizations}
              emptyMessage="No regularization requests raised yet."
            />
          </Card>
        </div>
      )}

      {/* Raise Regularization Modal */}
      <Modal
        open={!!regModalItem}
        onClose={() => setRegModalItem(null)}
        title="Raise Attendance Regularization"
        subtitle={
          regModalItem
            ? `${regModalItem.name} (${regModalItem.empId}) · ${formatDate(regModalItem.isoDate)}`
            : ''
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setRegModalItem(null)}>
              Cancel
            </Button>
            <Button type="submit" form="regularization-form">
              Submit Regularization
            </Button>
          </>
        }
      >
        {regModalItem && (
          <form id="regularization-form" onSubmit={handleCreateRegularization} className="space-y-4">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm">
              <span className="text-slate-600 dark:text-slate-300">Current Attendance Code</span>
              <Badge tone={regModalItem.code === 'A' ? 'red' : 'amber'} dot>
                {regModalItem.code} — {ATTENDANCE_LABELS[regModalItem.code]}
              </Badge>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Proposed Code *
              </label>
              <select
                value={proposedCode}
                onChange={(e) => setProposedCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {REGULARIZE_TARGET_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} — {ATTENDANCE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Reason *
              </label>
              <textarea
                rows={3}
                value={regReason}
                onChange={(e) => setRegReason(e.target.value)}
                placeholder="e.g., Client field visit approved by manager / Biometric punch missed"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {regError && <p className="mt-1 text-xs text-red-600">{regError}</p>}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
