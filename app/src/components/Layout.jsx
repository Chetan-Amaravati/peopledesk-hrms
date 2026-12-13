import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  CalendarOff,
  IndianRupee,
  UserPlus,
  FileBarChart2,
  GitBranch,
  History,
  Settings,
  RotateCcw,
  Monitor,
  ShieldCheck,
  Search,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { Button, Badge, ConfirmDialog, Modal } from './ui/index.js';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/workflow', label: 'HR Workflow', icon: GitBranch },
    ],
  },
  {
    label: 'People & Time',
    items: [
      { to: '/employees', label: 'Employees', icon: Users },
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
      { to: '/leave', label: 'Leave', icon: CalendarOff },
      { to: '/onboarding', label: 'Onboarding', icon: UserPlus },
    ],
  },
  {
    label: 'Compensation',
    items: [
      { to: '/payroll', label: 'Payroll', icon: IndianRupee },
      { to: '/reports', label: 'Reports', icon: FileBarChart2 },
    ],
  },
  {
    label: 'Governance',
    items: [
      { to: '/audit-log', label: 'Audit Log', icon: History },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

const ROUTE_META = {
  '/': { title: 'Dashboard', subtitle: 'Executive HR operations snapshot for November 2026' },
  '/employees': { title: 'Employees Directory', subtitle: 'Master employee records, profiles & privacy masking' },
  '/attendance': { title: 'Attendance Register', subtitle: '30-day grid, flags & regularization approvals' },
  '/leave': { title: 'Leave Management', subtitle: 'Leave requests, balances & monthly summary' },
  '/payroll': { title: 'Payroll & Statutory', subtitle: 'Proration, PF/ESI/PT compliance, lock & payslips' },
  '/onboarding': { title: 'Onboarding & Induction', subtitle: 'Document verification & Day-1 to Day-90 checklist' },
  '/reports': { title: 'HR Reports', subtitle: 'R1–R5 management reports with Excel & PDF export' },
  '/workflow': { title: 'HR Operations Workflow', subtitle: 'End-to-end 10-stage process map & controls' },
  '/audit-log': { title: 'Audit Log', subtitle: 'Immutable trail of edits, reveals & status locks' },
  '/settings': { title: 'Statutory & Policy Settings', subtitle: 'Configurable rates, ceilings & HR thresholds' },
};

export function Layout({ children }) {
  const { state, dispatch } = useHrms();
  const location = useLocation();
  const navigate = useNavigate();
  const [confirmReset, setConfirmReset] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [isTooNarrow, setIsTooNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );

  useEffect(() => {
    const onResize = () => setIsTooNarrow(window.innerWidth < 1100);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteQuery('');
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const meta = ROUTE_META[location.pathname] || {
    title: 'PeopleDesk HRMS',
    subtitle: 'November 2026 HR Operations',
  };

  const quickResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const pages = NAV_GROUPS.flatMap((g) => g.items).filter(
      (item) => !q || item.label.toLowerCase().includes(q)
    );
    const emps = state.employees
      .filter(
        (e) =>
          !q ||
          e.id.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          e.department.toLowerCase().includes(q)
      )
      .slice(0, 5);
    return { pages, emps };
  }, [paletteQuery, state.employees]);

  if (isTooNarrow) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-8 text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-gradient-to-br from-[#1F3A5F] to-[#0F8B8D] text-white flex items-center justify-center shadow-md">
            <Monitor className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900">Desktop Screen Required</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            PeopleDesk is designed for desktop screens. Please open it on a computer.
          </p>
          <p className="mt-4 text-xs text-slate-400">
            Minimum supported width: 1100px (recommended 1280px–1440px)
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-[#F4F6F9]">
      {/* Fixed 240px Modern Navy Sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 w-[240px] bg-gradient-to-b from-[#1F3A5F] via-[#1B3354] to-[#142640] text-white flex flex-col z-30 border-r border-slate-900/20 shadow-xl">
        <div className="px-5 py-5 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#0F8B8D] to-[#14B8A6] flex items-center justify-center font-bold text-sm shadow-md shadow-teal-950/40 ring-1 ring-white/20">
              PD
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight flex items-center gap-1.5">
                PeopleDesk
                <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-white/10 text-teal-200">
                  HRMS
                </span>
              </div>
              <div className="text-[11px] text-slate-300/90 truncate max-w-[150px]">
                {state.company}
              </div>
            </div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400/90">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      className={({ isActive }) =>
                        `group flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F8B8D] ${
                          isActive
                            ? 'bg-gradient-to-r from-[#0F8B8D] to-[#119D9F] text-white shadow-md shadow-teal-950/30 ring-1 ring-white/15'
                            : 'text-slate-200/90 hover:bg-white/8 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex items-center gap-2.5">
                            <Icon
                              className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                                isActive ? 'text-white' : 'text-slate-300 group-hover:translate-x-0.5 group-hover:text-teal-300'
                              }`}
                            />
                            <span>{item.label}</span>
                          </span>
                          {item.to === '/payroll' && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-full font-semibold ${
                                state.payrollStatus === 'Paid'
                                  ? 'bg-emerald-400/20 text-emerald-200'
                                  : state.payrollStatus === 'Processed'
                                  ? 'bg-white/20 text-white'
                                  : 'bg-amber-400/20 text-amber-200'
                              }`}
                            >
                              {state.payrollStatus}
                            </span>
                          )}
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3.5 border-t border-white/10">
          <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3 text-[11px] text-slate-300 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-white flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                Local Demo Active
              </span>
              <Sparkles className="h-3.5 w-3.5 text-teal-300" />
            </div>
            <div className="text-slate-300/80">Auto-saved in localStorage</div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 ml-[240px] print:ml-0 flex flex-col min-w-0">
        <header className="no-print sticky top-0 z-20 bg-white/85 backdrop-blur-md border-b border-slate-200/80 px-6 py-3 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900 tracking-tight leading-tight">
              {meta.title}
            </h1>
            <p className="text-xs text-slate-500">{meta.subtitle}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPaletteQuery('');
                setPaletteOpen(true);
              }}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-white hover:border-slate-300 px-2.5 py-1.5 text-xs text-slate-500 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F8B8D]"
            >
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Quick jump...</span>
              <kbd className="rounded bg-white border border-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
                Ctrl K
              </kbd>
            </button>

            <Badge tone="navy" dot>
              November 2026
            </Badge>
            <Badge tone="teal">
              <ShieldCheck className="h-3.5 w-3.5" />
              HR Admin
            </Badge>
            <Button
              variant="secondary"
              size="sm"
              className="whitespace-nowrap shrink-0"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset demo data
            </Button>
          </div>
        </header>

        <main className="flex-1 min-w-0 p-6 print:p-0 max-w-[1440px] w-full mx-auto">
          <div key={location.pathname} className="animate-page-enter min-w-0">
            {children}
          </div>
        </main>
      </div>

      {/* Quick Jump Command Modal */}
      <Modal
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        title="Quick Jump"
        subtitle="Navigate instantly to any HR module or employee record"
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={paletteQuery}
              onChange={(e) => setPaletteQuery(e.target.value)}
              placeholder="Type a module (Payroll, Reports) or employee name / ID..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>

          {quickResults.pages.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Modules
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {quickResults.pages.map((p) => {
                  const Icon = p.icon;
                  return (
                    <button
                      key={p.to}
                      type="button"
                      onClick={() => {
                        navigate(p.to);
                        setPaletteOpen(false);
                      }}
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 text-left text-sm hover:border-[#0F8B8D]/50 hover:bg-teal-50/40 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-800">
                        <Icon className="h-4 w-4 text-[#0F8B8D]" />
                        {p.label}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {quickResults.emps.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Employees Directory
              </div>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden">
                {quickResults.emps.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      navigate(`/employees?emp=${emp.id}`);
                      setPaletteOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-semibold text-[#1F3A5F] mr-2">{emp.id}</span>
                      <span className="font-medium text-slate-900">{emp.name}</span>
                      <span className="text-xs text-slate-500 ml-2">· {emp.department}</span>
                    </div>
                    <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={() => dispatch({ type: 'RESET_DEMO_DATA' })}
        title="Reset demo data?"
        message="This will clear all edits in localStorage and restore the original November 2026 seed dataset (data/seed.json)."
        confirmLabel="Reset demo data"
        confirmVariant="danger"
      />
    </div>
  );
}
