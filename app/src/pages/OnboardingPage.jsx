import React, { useMemo, useState } from 'react';
import { Check, CheckCircle2, ClipboardCheck, UserPlus } from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import {
  Badge,
  Button,
  Card,
  Modal,
  ProgressRing,
  Tabs,
} from '../components/ui/index.js';
import {
  createDefaultOnboardingChecklist,
  summarizeOnboarding,
} from '../lib/reports.js';
import { formatDate } from '../lib/formatters.js';

const DOC_STATUSES = ['Pending', 'Received', 'Verified', 'Not applicable'];
const INDUCTION_STATUSES = ['Pending', 'Scheduled', 'Done'];

function docStatusTone(status) {
  if (status === 'Verified') return 'green';
  if (status === 'Received') return 'teal';
  if (status === 'Pending') return 'amber';
  return 'grey';
}

function inductionStatusTone(status) {
  if (status === 'Done') return 'green';
  if (status === 'Scheduled') return 'teal';
  return 'amber';
}

function getInitials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function OnboardingPage() {
  const { state, dispatch } = useHrms();
  const [activeTab, setActiveTab] = useState('documents');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [docStatusFilter, setDocStatusFilter] = useState('All');
  const [indStatusFilter, setIndStatusFilter] = useState('All');
  const [startModalOpen, setStartModalOpen] = useState(false);
  const [newEmpId, setNewEmpId] = useState('');
  const [banner, setBanner] = useState('');

  const onboarding = state.onboarding;
  const activeEmployee = useMemo(
    () => state.employees.find((e) => e.id === onboarding?.employeeId) || null,
    [state.employees, onboarding]
  );

  const summary = useMemo(
    () => summarizeOnboarding(onboarding),
    [onboarding]
  );

  const categories = useMemo(() => {
    const set = new Set((onboarding?.documents || []).map((d) => d.category));
    return ['All', ...Array.from(set)];
  }, [onboarding]);

  const docCounts = useMemo(() => {
    const counts = { All: (onboarding?.documents || []).length };
    for (const st of DOC_STATUSES) counts[st] = 0;
    for (const doc of onboarding?.documents || []) {
      counts[doc.status] = (counts[doc.status] || 0) + 1;
    }
    return counts;
  }, [onboarding]);

  const indCounts = useMemo(() => {
    const counts = { All: (onboarding?.induction || []).length };
    for (const st of INDUCTION_STATUSES) counts[st] = 0;
    for (const item of onboarding?.induction || []) {
      counts[item.status] = (counts[item.status] || 0) + 1;
    }
    return counts;
  }, [onboarding]);

  const filteredDocuments = useMemo(() => {
    return (onboarding?.documents || [])
      .map((doc, originalIndex) => ({ ...doc, originalIndex }))
      .filter((doc) => {
        const matchCat = categoryFilter === 'All' || doc.category === categoryFilter;
        const matchStatus = docStatusFilter === 'All' || doc.status === docStatusFilter;
        return matchCat && matchStatus;
      });
  }, [onboarding, categoryFilter, docStatusFilter]);

  const filteredInduction = useMemo(() => {
    return (onboarding?.induction || [])
      .map((act, originalIndex) => ({ ...act, originalIndex }))
      .filter((act) => indStatusFilter === 'All' || act.status === indStatusFilter);
  }, [onboarding, indStatusFilter]);

  const onboardedEmpIds = useMemo(
    () => Object.keys(state.onboardings || { [onboarding?.employeeId]: onboarding }),
    [state.onboardings, onboarding]
  );

  const eligibleEmployees = useMemo(() => {
    return state.employees.filter((e) => !onboardedEmpIds.includes(e.id));
  }, [state.employees, onboardedEmpIds]);

  const openStartModal = () => {
    const fallback = eligibleEmployees[0]?.id || state.employees[0]?.id || '';
    setNewEmpId(fallback);
    setStartModalOpen(true);
  };

  const handleStartOnboarding = (e) => {
    e.preventDefault();
    if (!newEmpId) return;
    const checklist = createDefaultOnboardingChecklist(newEmpId, state.onboarding);
    dispatch({ type: 'START_ONBOARDING', payload: checklist });
    setStartModalOpen(false);
    setCategoryFilter('All');
    setDocStatusFilter('All');
    setIndStatusFilter('All');
    const emp = state.employees.find((em) => em.id === newEmpId);
    setBanner(
      `Started default onboarding & induction checklist for ${emp?.name || newEmpId} (${newEmpId}).`
    );
  };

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

      {/* Header Overview Card with Avatar & Progress Rings */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-2xl bg-gradient-to-br from-[#1F3A5F] to-[#0F8B8D] text-white flex items-center justify-center text-lg font-bold shadow-md shrink-0">
              {getInitials(activeEmployee?.name || onboarding?.employeeId)}
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="teal" dot>
                  Active Onboarding
                </Badge>
                <span className="font-mono text-xs font-semibold text-[#1F3A5F] bg-slate-100 px-2 py-0.5 rounded-md">
                  {onboarding?.employeeId}
                </span>
                <span className="text-xs text-slate-500">
                  Joined: {activeEmployee ? formatDate(activeEmployee.joiningDate) : '-'}
                </span>
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {activeEmployee
                  ? `${activeEmployee.name} (${activeEmployee.id})`
                  : onboarding?.employeeId}
              </h2>
              <p className="text-sm text-slate-600">
                {activeEmployee
                  ? `${activeEmployee.designation} · ${activeEmployee.department} · Manager: ${activeEmployee.manager}`
                  : ''}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                <span className="rounded-lg bg-slate-100/80 px-2.5 py-1">
                  Documents: <strong>{summary.docVerified} of {summary.docTotal}</strong> applicable items verified
                </span>
                <span className="rounded-lg bg-slate-100/80 px-2.5 py-1">
                  Induction: <strong>{summary.indDone} of {summary.indTotal}</strong> activities done
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <ProgressRing
              percentage={summary.docPct}
              size={86}
              strokeWidth={8}
              label="Documents Verified"
            />
            <ProgressRing
              percentage={summary.indPct}
              size={86}
              strokeWidth={8}
              label="Induction Done"
            />
            <div className="flex flex-col gap-2 pl-4 border-l border-slate-200">
              {onboardedEmpIds.length > 1 && (
                <select
                  value={onboarding?.employeeId}
                  onChange={(e) => {
                    dispatch({
                      type: 'SELECT_ONBOARDING_EMPLOYEE',
                      payload: e.target.value,
                    });
                    setCategoryFilter('All');
                    setDocStatusFilter('All');
                    setIndStatusFilter('All');
                  }}
                  aria-label="Switch active onboarding employee"
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                >
                  {onboardedEmpIds.map((id) => {
                    const emp = state.employees.find((e) => e.id === id);
                    return (
                      <option key={id} value={id}>
                        {id} — {emp?.name || id}
                      </option>
                    );
                  })}
                </select>
              )}
              <Button onClick={openStartModal}>
                <UserPlus className="h-4 w-4" />
                Start onboarding
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Tabs + Interactive Status & Category Filters */}
      <Card bodyClassName="py-3 px-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Tabs
            activeTab={activeTab}
            onChange={setActiveTab}
            tabs={[
              {
                id: 'documents',
                label: 'Document Checklist',
                count: `${summary.docVerified}/${summary.docTotal}`,
              },
              {
                id: 'induction',
                label: 'Induction Checklist',
                count: `${summary.indDone}/${summary.indTotal}`,
              },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'documents' ? (
              <>
                <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 border border-slate-200/60">
                  {['All', ...DOC_STATUSES].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDocStatusFilter(st)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                        docStatusFilter === st
                          ? 'bg-white text-[#1F3A5F] shadow-xs ring-1 ring-slate-200/70'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st} ({docCounts[st] ?? 0})
                    </button>
                  ))}
                </div>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter documents by category"
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat === 'All' ? 'All Categories' : cat}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <div className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 border border-slate-200/60">
                {['All', ...INDUCTION_STATUSES].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setIndStatusFilter(st)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all cursor-pointer ${
                      indStatusFilter === st
                        ? 'bg-white text-[#1F3A5F] shadow-xs ring-1 ring-slate-200/70'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st} ({indCounts[st] ?? 0})
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Card>

      {activeTab === 'documents' ? (
        <Card
          title="Joining & Statutory Document Verification"
          subtitle="Items marked 'Not applicable' are excluded from the verified denominator. Every status change logs to Audit Log."
          action={
            <Badge tone="navy">
              Showing {filteredDocuments.length} of {(onboarding?.documents || []).length}
            </Badge>
          }
        >
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-3 py-2.5">Checklist Item</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5">Owner</th>
                  <th className="px-3 py-2.5">Due</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Date</th>
                  <th className="px-3 py-2.5">Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDocuments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                      No documents match the selected filters.
                    </td>
                  </tr>
                ) : (
                  filteredDocuments.map((doc) => (
                    <tr
                      key={doc.item}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        doc.status === 'Verified' ? 'bg-emerald-50/15' : ''
                      }`}
                    >
                      <td className="px-3 py-2.5 font-medium text-slate-900">
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full shrink-0 ${
                              doc.status === 'Verified'
                                ? 'bg-emerald-500'
                                : doc.status === 'Received'
                                ? 'bg-[#0F8B8D]'
                                : doc.status === 'Pending'
                                ? 'bg-amber-500'
                                : 'bg-slate-300'
                            }`}
                          />
                          <span>{doc.item}</span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge tone="navy">{doc.category}</Badge>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{doc.owner}</td>
                      <td className="px-3 py-2.5 text-slate-600 whitespace-nowrap">
                        {doc.due}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <select
                            value={doc.status}
                            aria-label={`Status for ${doc.item}`}
                            onChange={(e) =>
                              dispatch({
                                type: 'UPDATE_ONBOARDING_DOC',
                                payload: {
                                  employeeId: onboarding.employeeId,
                                  index: doc.originalIndex,
                                  status: e.target.value,
                                },
                              })
                            }
                            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                          >
                            {DOC_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <Badge tone={docStatusTone(doc.status)} dot>
                            {doc.status}
                          </Badge>
                          {doc.status !== 'Verified' && doc.status !== 'Not applicable' && (
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'UPDATE_ONBOARDING_DOC',
                                  payload: {
                                    employeeId: onboarding.employeeId,
                                    index: doc.originalIndex,
                                    status: 'Verified',
                                  },
                                })
                              }
                              title="Quick-verify document"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              Verify
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(doc.date)}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {doc.remarks || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card
          title="Day-1 to Day-90 Induction Checklist"
          subtitle="Track orientation sessions, system setup, and HR check-ins."
          action={
            <Badge tone="teal" dot>
              <ClipboardCheck className="h-3.5 w-3.5" />
              {summary.indDone} / {summary.indTotal} Done ({summary.indPct}%)
            </Badge>
          }
        >
          <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/90 border-b border-slate-200/90 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-4 py-3">Induction Activity</th>
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInduction.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                      No induction activities match the selected status filter.
                    </td>
                  </tr>
                ) : (
                  filteredInduction.map((act) => (
                    <tr
                      key={act.activity}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        act.status === 'Done' ? 'bg-emerald-50/15' : ''
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {act.activity}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        <Badge tone="navy">{act.when}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{act.owner}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <select
                            value={act.status}
                            aria-label={`Status for ${act.activity}`}
                            onChange={(e) =>
                              dispatch({
                                type: 'UPDATE_INDUCTION_ITEM',
                                payload: {
                                  employeeId: onboarding.employeeId,
                                  index: act.originalIndex,
                                  status: e.target.value,
                                },
                              })
                            }
                            className="rounded-xl border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
                          >
                            {INDUCTION_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                          <Badge tone={inductionStatusTone(act.status)} dot>
                            {act.status}
                          </Badge>
                          {act.status !== 'Done' && (
                            <button
                              type="button"
                              onClick={() =>
                                dispatch({
                                  type: 'UPDATE_INDUCTION_ITEM',
                                  payload: {
                                    employeeId: onboarding.employeeId,
                                    index: act.originalIndex,
                                    status: 'Done',
                                  },
                                })
                              }
                              title="Mark induction activity Done"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                            >
                              <Check className="h-3 w-3" />
                              Mark Done
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDate(act.date)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Start Onboarding Modal */}
      <Modal
        open={startModalOpen}
        onClose={() => setStartModalOpen(false)}
        title="Start Onboarding Checklist"
        subtitle="Creates the default 18-item document checklist and 11-item induction plan for an employee."
        maxWidthClass="max-w-md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setStartModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="start-onboarding-form" disabled={!newEmpId}>
              Create Checklist
            </Button>
          </>
        }
      >
        <form id="start-onboarding-form" onSubmit={handleStartOnboarding} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Select Employee *
            </label>
            <select
              value={newEmpId}
              onChange={(e) => setNewEmpId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {(eligibleEmployees.length > 0 ? eligibleEmployees : state.employees).map(
                (emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.id} — {emp.name} ({emp.department})
                  </option>
                )
              )}
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              EMP004&apos;s onboarding record stays preserved—you can switch between onboarded
              employees anytime.
            </p>
          </div>
        </form>
      </Modal>
    </div>
  );
}
