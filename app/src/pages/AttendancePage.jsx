import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Clock,
  FileWarning,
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
import { formatDate, formatPercent } from '../lib/formatters.js';

const CODE_STYLES = {
  P: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
  LP: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  A: 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100',
  WO: 'bg-slate-200/80 text-slate-600 border-slate-300 hover:bg-slate-200',
  CL: 'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100',
  SL: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
  EL: 'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100',
  NJ: 'bg-slate-100 text-slate-400 border-slate-200 hover:bg-slate-200',
};

const REGULARIZE_TARGET_CODES = ['P', 'CL', 'SL', 'EL'];

export function AttendancePage() {
  const { state, dispatch } = useHrms();
  const [activeTab, setActiveTab] = useState('register');
  const [deptFilter, setDeptFilter] = useState('All');
  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [highlightCode, setHighlightCode] = useState(null);

  const [editingCell, setEditingCell] = useState(null);

  const [discCodeFilter, setDiscCodeFilter] = useState('All');
  const [regModalItem, setRegModalItem] = useState(null);
  const [proposedCode, setProposedCode] = useState('P');
  const [regReason, setRegReason] = useState('');
  const [regError, setRegError] = useState('');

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

  const attendanceReport = useMemo(
    () =>
      summarizeAllAttendance(state.employees, state.attendance, state.settings),
    [state.employees, state.attendance, state.settings]
  );

  const departments = useMemo(() => {
    const depts = new Set(state.employees.map((e) => e.department));
    return ['All', ...Array.from(depts)];
  }, [state.employees]);

  const filteredEmployees = useMemo(() => {
    return state.employees.filter((emp) => {
      const matchesDept = deptFilter === 'All' || emp.department === deptFilter;
      if (!matchesDept) return false;
      if (!flaggedOnly) return true;
      const summary = attendanceReport.byEmployee[emp.id];
      return summary && (summary.flags.length > 0 || summary.belowTarget);
    });
  }, [state.employees, deptFilter, flaggedOnly, attendanceReport]);

  const discrepancies = useMemo(() => {
    const all = extractDiscrepancies(
      state.employees,
      state.attendance,
      state.month
    );
    return all.filter((d) => {
      const matchesDept = deptFilter === 'All' || d.department === deptFilter;
      const matchesCode = discCodeFilter === 'All' || d.code === discCodeFilter;
      return matchesDept && matchesCode;
    });
  }, [state.employees, state.attendance, state.month, deptFilter, discCodeFilter]);

  const openRegularizeModal = (item) => {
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
    setRegModalItem(null);
  };

  const discrepancyColumns = [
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
          <div className="font-medium text-slate-900">{row.name}</div>
          <div className="text-xs text-slate-500">{row.department}</div>
        </div>
      ),
    },
    {
      key: 'isoDate',
      label: 'Date',
      render: (row) => (
        <span className="font-medium">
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
        <Button size="sm" variant="secondary" onClick={() => openRegularizeModal(row)}>
          Raise Regularization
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
          <div className="font-medium text-slate-900">
            {row.name} ({row.empId})
          </div>
          <div className="text-xs text-slate-500">{row.department}</div>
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
          <Badge tone={row.currentCode === 'A' ? 'red' : 'amber'}>
            {row.currentCode}
          </Badge>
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
            row.status === 'Approved'
              ? 'green'
              : row.status === 'Rejected'
              ? 'red'
              : 'amber'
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
      render: (row) =>
        row.status === 'Pending' ? (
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
        ) : (
          <span className="text-xs text-slate-400">Closed</span>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Top KPI Row */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard
          label="Company Avg Attendance"
          value={formatPercent(attendanceReport.companyAvgAttendancePct)}
          subtext={`Target: ${(state.settings.attendanceTarget * 100).toFixed(0)}%`}
          icon={CalendarCheck}
          tone="teal"
        />
        <StatCard
          label="Total Late Marks"
          value={attendanceReport.totalLateMarks}
          subtext={`Flag at >= ${state.settings.lateFlagAt} late marks`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Total Absent Days"
          value={attendanceReport.totalAbsentDays}
          subtext={`Flag at >= ${state.settings.absenteeismFlagAt} absent days`}
          icon={AlertTriangle}
          tone="red"
        />
        <StatCard
          label="Total Leave Days (Grid)"
          value={attendanceReport.totalLeaveDays}
          subtext="CL + SL + EL across November"
          icon={FileWarning}
          tone="navy"
        />
      </div>

      {/* Tabs & Department Filter Bar */}
      <Card bodyClassName="py-3 px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              { id: 'register', label: 'Monthly Register', count: filteredEmployees.length },
              { id: 'discrepancies', label: 'Discrepancies', count: discrepancies.length },
            ]}
          />

          <div className="flex items-center gap-3">
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter attendance by department"
              className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {departments.map((d) => (
                <option key={d} value={d}>
                  {d === 'All' ? 'All Departments' : d}
                </option>
              ))}
            </select>

            {activeTab === 'register' && (
              <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 cursor-pointer select-none hover:bg-white transition-colors">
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

      {activeTab === 'register' ? (
        <Card
          title="November 2026 Attendance Register"
          subtitle="Click any day cell to edit its code. Click any legend pill on the right to highlight matching days."
          action={
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {ATTENDANCE_CODES.map((code) => {
                const isSelected = highlightCode === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setHighlightCode(isSelected ? null : code)}
                    title={`Click to highlight all ${ATTENDANCE_LABELS[code]} cells`}
                    className={`inline-flex items-center rounded-lg border px-2 py-1 font-semibold transition-all cursor-pointer ${
                      CODE_STYLES[code]
                    } ${
                      isSelected
                        ? 'ring-2 ring-[#1F3A5F] scale-105 shadow-xs'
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
                <tr className="bg-slate-50/90 border-b border-slate-200">
                  <th className="sticky left-0 z-20 bg-slate-50 px-3 py-2.5 text-left font-semibold text-slate-700 min-w-[76px] border-r border-slate-200">
                    Emp ID
                  </th>
                  <th className="sticky left-[76px] z-20 bg-slate-50 px-3 py-2.5 text-left font-semibold text-slate-700 min-w-[165px] border-r border-slate-300 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.08)]">
                    Employee
                  </th>
                  {monthDays.map((d) => (
                    <th
                      key={d.day}
                      className={`px-1 py-2 text-center font-medium min-w-[36px] border-r border-slate-100 ${
                        d.isSunday ? 'bg-slate-200/70 text-slate-600' : 'text-slate-600'
                      }`}
                    >
                      <div className="font-semibold">{d.day}</div>
                      <div className="text-[10px] font-normal">{d.weekday}</div>
                    </th>
                  ))}
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 border-l border-slate-300 whitespace-nowrap">
                    Work
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 whitespace-nowrap">
                    Pres
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 whitespace-nowrap">
                    Late
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 whitespace-nowrap">
                    Abs
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 whitespace-nowrap">
                    Leave
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 whitespace-nowrap">
                    Att %
                  </th>
                  <th className="px-2.5 py-2 text-right font-semibold text-slate-700 whitespace-nowrap">
                    Pres %
                  </th>
                  <th className="px-3 py-2 text-left font-semibold text-slate-700 min-w-[175px]">
                    Flags
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployees.length === 0 ? (
                  <tr>
                    <td colSpan={40} className="px-4 py-10 text-center text-sm text-slate-500">
                      No employees match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredEmployees.map((emp) => {
                    const rowCodes = state.attendance[emp.id] || [];
                    const summary = attendanceReport.byEmployee[emp.id];

                    return (
                      <tr key={emp.id} className="group hover:bg-teal-50/35 transition-colors">
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-teal-50/40 px-3 py-2 font-mono font-semibold text-[#1F3A5F] border-r border-slate-200 whitespace-nowrap transition-colors">
                          {emp.id}
                        </td>
                        <td className="sticky left-[76px] z-10 bg-white group-hover:bg-teal-50/40 px-3 py-2 border-r border-slate-300 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.06)] whitespace-nowrap transition-colors">
                          <div className="font-semibold text-slate-900">{emp.name}</div>
                          <div className="text-[10px] text-slate-500">{emp.department}</div>
                        </td>

                        {monthDays.map((d, idx) => {
                          const code = rowCodes[idx] || (d.isSunday ? 'WO' : 'P');
                          const isEditing =
                            editingCell?.empId === emp.id && editingCell?.dayIndex === idx;
                          const dimmed = highlightCode && highlightCode !== code;
                          const emphasized = highlightCode && highlightCode === code;

                          return (
                            <td
                              key={d.day}
                              className={`relative p-1 text-center border-r border-slate-100 ${
                                d.isSunday ? 'bg-slate-100/80' : ''
                              }`}
                            >
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingCell(
                                    isEditing ? null : { empId: emp.id, dayIndex: idx }
                                  );
                                }}
                                title={`${emp.name} · ${formatDate(d.iso)}: ${ATTENDANCE_LABELS[code]}`}
                                className={`w-7.5 h-6.5 rounded-md border text-[11px] font-semibold transition-all duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#0F8B8D] ${
                                  CODE_STYLES[code] || CODE_STYLES.P
                                } ${dimmed ? 'opacity-25' : ''} ${
                                  emphasized ? 'ring-2 ring-[#1F3A5F] scale-110 shadow-xs' : 'hover:scale-105'
                                }`}
                              >
                                {code}
                              </button>

                              {isEditing && (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className="animate-modal-pop absolute left-0 top-8 z-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-2xl text-left"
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
                                      className={`w-full flex items-center justify-between rounded-lg px-2 py-1.5 text-xs hover:bg-slate-100 transition-colors cursor-pointer ${
                                        opt === code ? 'font-bold text-[#0F8B8D] bg-teal-50/60' : 'text-slate-700'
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

                        <td className="px-2.5 py-2 text-right tabular-nums border-l border-slate-300 font-medium">
                          {summary.workingDays}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          {summary.present}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          <span className={summary.late >= state.settings.lateFlagAt ? 'font-bold text-amber-700' : ''}>
                            {summary.late}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          <span className={summary.absent >= state.settings.absenteeismFlagAt ? 'font-bold text-red-600' : ''}>
                            {summary.absent}
                          </span>
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums">
                          {summary.leave}
                        </td>
                        <td
                          className={`px-2.5 py-2 text-right tabular-nums font-bold ${
                            summary.belowTarget ? 'text-red-600' : 'text-emerald-700'
                          }`}
                        >
                          {formatPercent(summary.attendancePct)}
                        </td>
                        <td className="px-2.5 py-2 text-right tabular-nums text-slate-600">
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
      ) : (
        <div className="space-y-5">
          <Card
            title="Attendance Discrepancies (Absent & Late Entries)"
            subtitle="Review A (Absent) and LP (Late Present) records and raise a regularization request if justified."
            action={
              <select
                value={discCodeFilter}
                onChange={(e) => setDiscCodeFilter(e.target.value)}
                aria-label="Filter discrepancy code"
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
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
            subtitle="Approving a regularization automatically updates the November attendance register and records an audit entry."
            action={<Badge tone="navy">{state.regularizations.length} requests</Badge>}
          >
            <Table
              columns={regColumns}
              data={state.regularizations}
              emptyMessage="No regularization requests raised yet. Click 'Raise Regularization' above to submit one."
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
            <div className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm">
              <span className="text-slate-600">Current Attendance Code</span>
              <Badge tone={regModalItem.code === 'A' ? 'red' : 'amber'} dot>
                {regModalItem.code} — {ATTENDANCE_LABELS[regModalItem.code]}
              </Badge>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Proposed Code *
              </label>
              <select
                value={proposedCode}
                onChange={(e) => setProposedCode(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              >
                {REGULARIZE_TARGET_CODES.map((code) => (
                  <option key={code} value={code}>
                    {code} — {ATTENDANCE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Reason *
              </label>
              <textarea
                rows={3}
                value={regReason}
                onChange={(e) => setRegReason(e.target.value)}
                placeholder="e.g., Client field visit approved by manager / Biometric punch missed"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
              />
              {regError && <p className="mt-1 text-xs text-red-600">{regError}</p>}
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
