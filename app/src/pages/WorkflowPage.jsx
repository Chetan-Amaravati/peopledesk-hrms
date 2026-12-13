import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Database,
  ExternalLink,
  Layers,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Badge, Card } from '../components/ui/index.js';

const WORKFLOW_STEPS = [
  {
    step: '01',
    title: 'Recruit',
    phase: 'Hiring & Setup',
    route: null,
    whatHrDoes: 'Shortlists candidate, finalizes CTC offer, and captures joining date and role details.',
    dataMoves: 'Candidate profile, agreed salary structure, joining date → Onboarding.',
    whatCanGoWrong: 'Offer letter signed late or wrong joining date passed to HR ops.',
  },
  {
    step: '02',
    title: 'Onboard',
    phase: 'Hiring & Setup',
    route: '/onboarding',
    whatHrDoes: 'Collects KYC/education/bank proofs, issues appointment letter, runs Day-1 induction.',
    dataMoves: 'Verified documents, bank details, UAN, created Emp ID → Employee Master.',
    whatCanGoWrong: 'Missing UAN/PF Form 11 or unverified bank details delaying first salary.',
  },
  {
    step: '03',
    title: 'Employee Master',
    phase: 'Hiring & Setup',
    route: '/employees',
    whatHrDoes: 'Maintains single source of truth: department, designation, manager, masked contact, status.',
    dataMoves: 'Emp ID & joining date feed Attendance, Leave, Payroll, and Exit reports.',
    whatCanGoWrong: 'Duplicate Emp IDs or stale status causing exited staff to stay on payroll.',
  },
  {
    step: '04',
    title: 'Attendance',
    phase: 'Time & Leave',
    route: '/attendance',
    whatHrDoes: 'Tracks daily P/LP/A/WO/CL/SL/EL/NJ codes, flags exceptions, resolves regularizations.',
    dataMoves: 'Working days, late marks, absent days & unpaid days → Payroll Inputs.',
    whatCanGoWrong: 'Missed biometric punches or unapproved absences distorting unpaid days.',
  },
  {
    step: '05',
    title: 'Leave',
    phase: 'Time & Leave',
    route: '/leave',
    whatHrDoes: 'Approves CL/SL/EL requests (excluding Sundays) and enforces remaining leave balances.',
    dataMoves: 'Approved leave codes sync into Attendance register and Leave Balance summary.',
    whatCanGoWrong: 'Negative leave balances or approved leave accidentally marked as Absent.',
  },
  {
    step: '06',
    title: 'Payroll Inputs',
    phase: 'Payroll & Statutory',
    route: '/payroll',
    whatHrDoes: 'Closes monthly cut-off: verifies unpaid days, new joiner proration, exits, and recoveries.',
    dataMoves: 'Paid days (30 − unpaid) + salary structure + other deductions → Payroll Processing.',
    whatCanGoWrong: 'Late attendance edits after cut-off date causing wrong salary payouts.',
  },
  {
    step: '07',
    title: 'Payroll Processing',
    phase: 'Payroll & Statutory',
    route: '/payroll',
    whatHrDoes: 'Calculates earned components, applies PF/ESI/PT, locks month (Draft → Processed → Paid).',
    dataMoves: 'Net pay, payslips, and employer CTC → Statutory & Reports.',
    whatCanGoWrong: 'Forgetting to lock the month or using earned gross instead of full gross for ESI.',
  },
  {
    step: '08',
    title: 'Statutory (PF, ESI, PT)',
    phase: 'Payroll & Statutory',
    route: '/settings',
    whatHrDoes: 'Prepares EPF (12% capped at Rs 25,000), ESIC (0.75% + 3.25% <= Rs 21,000), and PT challans.',
    dataMoves: 'Monthly employee + employer liabilities due by the 15th of the next month.',
    whatCanGoWrong: 'Hard-coded outdated ceilings or missing the 15th challan due date penalty.',
  },
  {
    step: '09',
    title: 'Reports',
    phase: 'Reporting & Exit',
    route: '/reports',
    whatHrDoes: 'Generates R1–R5 (Master, Attendance, Leave, Payroll, Joiners & Exits) and exports to Excel.',
    dataMoves: 'Unified management & compliance reports from one shared dataset.',
    whatCanGoWrong: 'Manually maintained spreadsheets disagreeing on headcount or net pay.',
  },
  {
    step: '10',
    title: 'Exit',
    phase: 'Reporting & Exit',
    route: '/reports',
    whatHrDoes: 'Updates Notice Period / Exited status, last working day, F&F recoveries, and revokes access.',
    dataMoves: 'Exit reason and last working day feed Attrition % (R5) and payroll cut-off.',
    whatCanGoWrong: 'Unrecovered salary advances or failing to deactivate system access on exit.',
  },
];

function phaseTone(phase) {
  if (phase === 'Hiring & Setup') return 'navy';
  if (phase === 'Time & Leave') return 'teal';
  if (phase === 'Payroll & Statutory') return 'amber';
  return 'green';
}

export function WorkflowPage() {
  const [activeStep, setActiveStep] = useState(null);

  const visibleSteps = activeStep
    ? WORKFLOW_STEPS.filter((s) => s.step === activeStep)
    : WORKFLOW_STEPS;

  return (
    <div className="space-y-6">
      {/* Interactive 10-Stage Visual Pipeline Map */}
      <Card
        title="End-to-End HR Operations Cycle"
        subtitle="Click any stage in the flow map below to spotlight its inputs, handoffs, and failure controls."
        action={
          <div className="flex items-center gap-2">
            {activeStep && (
              <button
                type="button"
                onClick={() => setActiveStep(null)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-white cursor-pointer"
              >
                Show all 10 stages
              </button>
            )}
            <Badge tone="teal" dot>
              Submission Deliverable
            </Badge>
          </div>
        }
      >
        {/* Two connected 5-stage visual pipeline rows */}
        <div className="space-y-3 mb-6 rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
          {[WORKFLOW_STEPS.slice(0, 5), WORKFLOW_STEPS.slice(5, 10)].map(
            (row, rowIdx) => (
              <div key={rowIdx} className="grid grid-cols-5 gap-2 items-center">
                {row.map((item, idx) => {
                  const isSelected = activeStep === item.step;
                  const globalIdx = rowIdx * 5 + idx;
                  return (
                    <div key={item.step} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setActiveStep((prev) =>
                            prev === item.step ? null : item.step
                          )
                        }
                        className={`flex-1 flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-gradient-to-r from-[#1F3A5F] to-[#0F8B8D] text-white border-transparent shadow-md scale-[1.01]'
                            : 'bg-white border-slate-200/90 hover:border-[#0F8B8D]/60 hover:shadow-xs'
                        }`}
                      >
                        <span
                          className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-[11px] font-bold shrink-0 ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : 'bg-[#1F3A5F] text-white'
                          }`}
                        >
                          {item.step}
                        </span>
                        <div className="min-w-0">
                          <div
                            className={`text-xs font-bold truncate ${
                              isSelected ? 'text-white' : 'text-slate-900'
                            }`}
                          >
                            {item.title}
                          </div>
                          <div
                            className={`text-[10px] truncate ${
                              isSelected ? 'text-teal-100' : 'text-slate-500'
                            }`}
                          >
                            {item.phase}
                          </div>
                        </div>
                      </button>
                      {globalIdx < WORKFLOW_STEPS.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      )}
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>

        {/* Detailed Stage Cards */}
        <div className={activeStep ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-2 gap-4'}>
          {visibleSteps.map((item) => {
            const idx = WORKFLOW_STEPS.findIndex((s) => s.step === item.step);
            return (
              <div
                key={item.step}
                onClick={() => setActiveStep(activeStep === item.step ? null : item.step)}
                className={`group relative rounded-2xl border p-4.5 flex flex-col justify-between transition-all duration-150 cursor-pointer ${
                  activeStep === item.step
                    ? 'border-[#0F8B8D] bg-teal-50/25 shadow-md ring-1 ring-[#0F8B8D]/30'
                    : 'border-slate-200/80 bg-white hover:-translate-y-0.5 hover:border-[#0F8B8D]/50 hover:shadow-md'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-gradient-to-br from-[#1F3A5F] to-[#0F8B8D] text-white text-xs font-bold shadow-xs">
                        {item.step}
                      </span>
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{item.title}</h3>
                      </div>
                      <Badge tone={phaseTone(item.phase)}>{item.phase}</Badge>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.route && (
                        <Link
                          to={item.route}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50/70 px-2.5 py-1 text-xs font-semibold text-[#0F8B8D] hover:bg-teal-100/70 transition-colors"
                        >
                          Open screen
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      {idx < WORKFLOW_STEPS.length - 1 && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-slate-400">
                          Next <ArrowRight className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </div>

                  <dl className="space-y-2.5 text-xs">
                    <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-2.5">
                      <dt className="font-semibold text-slate-800 flex items-center gap-1.5 mb-0.5">
                        <UserCheck className="h-3.5 w-3.5 text-[#0F8B8D]" />
                        What HR does:
                      </dt>
                      <dd className="text-slate-600 leading-relaxed">{item.whatHrDoes}</dd>
                    </div>
                    <div className="rounded-xl bg-slate-50/90 border border-slate-200/70 p-2.5">
                      <dt className="font-semibold text-[#1F3A5F] flex items-center gap-1.5 mb-0.5">
                        <Database className="h-3.5 w-3.5 text-[#1F3A5F]" />
                        What data moves:
                      </dt>
                      <dd className="text-slate-600 leading-relaxed">{item.dataMoves}</dd>
                    </div>
                    <div className="rounded-xl bg-red-50/50 border border-red-200/60 p-2.5">
                      <dt className="font-semibold text-red-700 flex items-center gap-1.5 mb-0.5">
                        <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                        What can go wrong:
                      </dt>
                      <dd className="text-slate-700 leading-relaxed">{item.whatCanGoWrong}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="How Modules Depend on Each Other & Built-In Controls"
        subtitle="Key operational safeguards demonstrated across PeopleDesk HRMS"
        action={
          <Badge tone="navy" dot>
            <ShieldCheck className="h-3.5 w-3.5" />
            Data Integrity Controls
          </Badge>
        }
      >
        <div className="grid grid-cols-2 gap-5 text-xs text-slate-700 leading-relaxed">
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0F8B8D]" />
              Module Dependencies
            </h4>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8B8D] shrink-0 mt-0.5" />
                <span>
                  <strong>Employee Master is the anchor:</strong> Every record in Attendance, Leave,
                  Payroll, Onboarding, and Reports links by <code className="font-mono bg-white px-1 rounded border border-slate-200">Emp ID</code>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8B8D] shrink-0 mt-0.5" />
                <span>
                  <strong>Attendance &amp; Leave feed Payroll:</strong> Attendance calculates unpaid days (Absent + Not Joined), while Leave excludes Sundays and blocks over-balance requests.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8B8D] shrink-0 mt-0.5" />
                <span>
                  <strong>Payroll lock protects numbers:</strong> Transitioning Payroll from{' '}
                  <strong>Draft → Processed</strong> locks salary structures so reports and payslips match.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#0F8B8D] shrink-0 mt-0.5" />
                <span>
                  <strong>Single source for R1–R5:</strong> All five reports read from the exact same pure functions in <code className="font-mono bg-white px-1 rounded border border-slate-200">src/lib/</code>.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-2.5">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1F3A5F]" />
              Built-In Governance Controls
            </h4>
            <ul className="space-y-2">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1F3A5F] shrink-0 mt-0.5" />
                <span>
                  <strong>Dropdown-only codes &amp; validations:</strong> Prevents invalid attendance codes, malformed emails/mobiles, or negative leave balances.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1F3A5F] shrink-0 mt-0.5" />
                <span>
                  <strong>Privacy masking + Audit Log:</strong> Mobile, email, and salary are masked by default; every Reveal and edit logs old vs. new values.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1F3A5F] shrink-0 mt-0.5" />
                <span>
                  <strong>Externalized statutory settings:</strong> PF ceiling (Rs 25,000), ESI ceiling (Rs 21,000), and PT live in Settings—never hard-coded in formulas.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#1F3A5F] shrink-0 mt-0.5" />
                <span>
                  <strong>Regularization trail:</strong> Absent/Late corrections use a formal Pending → Approved/Rejected workflow instead of silent overwrites.
                </span>
              </li>
            </ul>
          </div>
        </div>
      </Card>
    </div>
  );
}
