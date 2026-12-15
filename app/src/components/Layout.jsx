import React, { useEffect, useMemo, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarCheck,
  CalendarOff,
  CheckCheck,
  ChevronRight,
  FileBarChart2,
  GitBranch,
  History,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Monitor,
  Moon,
  Network,
  PanelLeftClose,
  PanelLeftOpen,
  Radio,
  RotateCcw,
  Search,
  Settings,
  Sun,
  UserPlus,
  Users,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { Badge, Button, ConfirmDialog, Modal, Toast } from './ui/index.js';

const ROLE_NAV_GROUPS = {
  ceo: [
    {
      label: 'Executive',
      items: [
        { to: '/', label: 'CEO Dashboard', icon: LayoutDashboard },
        { to: '/reports', label: 'Reports', icon: FileBarChart2 },
        { to: '/workflow', label: 'HR Workflow', icon: GitBranch },
      ],
    },
    {
      label: 'Organization',
      items: [
        { to: '/employees', label: 'Employees', icon: Users },
        { to: '/org-chart', label: 'Org Chart', icon: Network },
        { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
        { to: '/leave', label: 'Leave', icon: CalendarOff },
        { to: '/payroll', label: 'Payroll', icon: IndianRupee },
      ],
    },
  ],
  hr_admin: [
    {
      label: 'Overview',
      items: [
        { to: '/', label: 'HR Dashboard', icon: LayoutDashboard },
        { to: '/workflow', label: 'HR Workflow', icon: GitBranch },
      ],
    },
    {
      label: 'People & Time',
      items: [
        { to: '/employees', label: 'Employees', icon: Users },
        { to: '/org-chart', label: 'Org Chart', icon: Network },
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
  ],
  manager: [
    {
      label: 'Manager Space',
      items: [
        { to: '/', label: 'Team Dashboard', icon: LayoutDashboard },
        { to: '/employees', label: 'Team Directory', icon: Users },
        { to: '/org-chart', label: 'Org Chart', icon: Network },
        { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
        { to: '/leave', label: 'Leave & Approvals', icon: CalendarOff },
        { to: '/workflow', label: 'HR Workflow', icon: GitBranch },
      ],
    },
  ],
  employee: [
    {
      label: 'Self Service',
      items: [
        { to: '/', label: 'My Home', icon: LayoutDashboard },
        { to: '/org-chart', label: 'Org Chart', icon: Network },
        { to: '/attendance', label: 'My Attendance', icon: CalendarCheck },
        { to: '/leave', label: 'My Leave', icon: CalendarOff },
        { to: '/payroll', label: 'My Payslips', icon: IndianRupee },
        { to: '/workflow', label: 'HR Workflow', icon: GitBranch },
      ],
    },
  ],
};

const ROUTE_META = {
  '/': { title: 'Dashboard', subtitle: 'Live HR operations & role workspace' },
  '/employees': { title: 'Employees Directory', subtitle: 'Master employee records & privacy controls' },
  '/org-chart': { title: 'Organisation Chart', subtitle: 'Interactive reporting hierarchy & branches' },
  '/attendance': { title: 'Attendance Register', subtitle: 'Daily check-ins, monthly grid & regularizations' },
  '/leave': { title: 'Leave Management', subtitle: 'Leave requests, balances & monthly summary' },
  '/payroll': { title: 'Payroll & Statutory', subtitle: 'Proration, PF/ESI/PT compliance & payslips' },
  '/onboarding': { title: 'Onboarding & Induction', subtitle: 'Document verification & induction checklist' },
  '/reports': { title: 'HR Reports', subtitle: 'Management reports with Excel & PDF export' },
  '/workflow': { title: 'HR Operations Workflow', subtitle: 'End-to-end 10-stage process map' },
  '/audit-log': { title: 'Audit Log', subtitle: 'Immutable trail of logins, edits & locks' },
  '/settings': { title: 'Statutory & Policy Settings', subtitle: 'Configurable rates, ceilings & HR rules' },
};

const MONTH_OPTIONS = [
  { value: '2026-10', label: 'October 2026' },
  { value: '2026-11', label: 'November 2026' },
  { value: '2026-12', label: 'December 2026' },
];

export function Layout({ children }) {
  const { session, company, state, dispatch, logout, toast, dismissToast } = useHrms();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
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

  useEffect(() => {
    if (!notifOpen) return;
    const close = () => setNotifOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [notifOpen]);

  const role = session?.role || 'hr_admin';
  const navGroups = ROLE_NAV_GROUPS[role] || ROLE_NAV_GROUPS.hr_admin;
  const canSeeEmployeesInSearch = role === 'ceo' || role === 'hr_admin' || role === 'manager';

  const roleNotifications = useMemo(() => {
    const all = company.notifications || [];
    if (role === 'ceo') {
      return all.filter(
        (n) =>
          n.targetEmpId === session?.empId ||
          n.targetRole === 'ceo' ||
          n.targetRole === 'hr_admin' ||
          (!n.targetRole && !n.targetEmpId)
      );
    }
    return all.filter(
      (n) =>
        n.targetEmpId === session?.empId ||
        n.targetRole === role ||
        (!n.targetRole && !n.targetEmpId)
    );
  }, [company.notifications, role, session?.empId]);

  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const meta = ROUTE_META[location.pathname] || {
    title: 'PeopleDesk HRMS',
    subtitle: company.name,
  };

  const quickResults = useMemo(() => {
    const q = paletteQuery.trim().toLowerCase();
    const pages = navGroups.flatMap((g) => g.items).filter(
      (item) => !q || item.label.toLowerCase().includes(q)
    );
    const emps = canSeeEmployeesInSearch
      ? state.employees
          .filter(
            (e) =>
              !q ||
              e.id.toLowerCase().includes(q) ||
              e.name.toLowerCase().includes(q) ||
              e.department.toLowerCase().includes(q)
          )
          .slice(0, 5)
      : [];
    return { pages, emps };
  }, [paletteQuery, navGroups, canSeeEmployeesInSearch, state.employees]);

  if (isTooNarrow) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-slate-950 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-lg p-8 text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-gradient-to-br from-[#1F3A5F] to-[#0F8B8D] text-white flex items-center justify-center shadow-md">
            <Monitor className="h-6 w-6" />
          </div>
          <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
            Desktop Screen Required
          </h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            PeopleDesk is designed for desktop screens (1280px and above). Please open it on a computer.
          </p>
        </div>
      </div>
    );
  }

  const sidebarWidth = collapsed ? 'w-[78px]' : 'w-[248px]';
  const mainOffset = collapsed ? 'ml-[78px]' : 'ml-[248px]';

  return (
    <div className="min-h-screen flex bg-[#F4F6F9] dark:bg-slate-950 transition-colors">
      {/* Collapsible Multi-Company Role Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 ${sidebarWidth} bg-gradient-to-b from-[#172C48] via-[#1B3354] to-[#122238] text-white flex flex-col z-30 border-r border-slate-900/30 shadow-xl transition-all duration-200`}
      >
        <div
          className={`border-b border-white/10 flex ${
            collapsed
              ? 'flex-col items-center gap-2 px-2 py-3'
              : 'items-center justify-between gap-2 px-4 py-3.5'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="h-9 w-9 rounded-xl flex items-center justify-center font-bold text-sm shadow-md ring-1 ring-white/20 shrink-0"
              style={{ backgroundColor: company.accentColor || '#0F8B8D' }}
            >
              {company.shortCode}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-bold tracking-tight truncate">
                  {company.name}
                </div>
                <div className="text-[11px] text-teal-200/90 truncate">
                  PeopleDesk HRMS · {session?.roleLabel}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2" aria-label="Main navigation">
          {navGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <div className="px-3 mb-0.5 text-[10px] font-semibold uppercase tracking-widest text-slate-400/90">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group flex items-center ${
                          collapsed ? 'justify-center px-2' : 'justify-between px-3'
                        } py-1.5 rounded-xl text-[13px] font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F8B8D] ${
                          isActive
                            ? 'bg-gradient-to-r from-[#0F8B8D] to-[#119D9F] text-white shadow-md shadow-teal-950/30 ring-1 ring-white/15'
                            : 'text-slate-200/90 hover:bg-white/8 hover:text-white'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 transition-transform duration-150 ${
                                isActive
                                  ? 'text-white'
                                  : 'text-slate-300 group-hover:text-teal-300'
                              }`}
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </span>
                          {!collapsed && item.to === '/payroll' && (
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

        <div className="p-2.5 border-t border-white/10 space-y-1.5">
          {!collapsed && (
            <div className="rounded-xl bg-white/[0.06] border border-white/10 p-2.5 text-[11px] text-slate-300 space-y-1">
              <div className="flex items-center justify-between font-semibold text-white">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Live Tab Sync
                </span>
                <Radio className="h-3.5 w-3.5 text-teal-300" />
              </div>
              <div className="text-slate-300/80 truncate">
                {session?.name} ({session?.empId})
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login', { replace: true });
            }}
            title="Switch role or company"
            className={`w-full flex items-center ${
              collapsed ? 'justify-center' : 'justify-center gap-2'
            } rounded-xl border border-white/15 bg-white/5 hover:bg-white/12 px-3 py-2 text-xs font-medium text-slate-200 transition-colors cursor-pointer`}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>Switch Role / Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`flex-1 ${mainOffset} print:ml-0 flex flex-col min-w-0 transition-all duration-200`}>
        <header className="no-print sticky top-0 z-20 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-6 py-3 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
              {meta.title}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              {company.shortCode} · {meta.subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPaletteQuery('');
                setPaletteOpen(true);
              }}
              className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-800 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-300 transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F8B8D]"
            >
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Quick jump...</span>
              <kbd className="rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                Ctrl K
              </kbd>
            </button>

            <select
              value={state.month}
              onChange={(e) => dispatch({ type: 'SET_ACTIVE_MONTH', payload: e.target.value })}
              aria-label="Active payroll and attendance month"
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            {/* Notifications Bell */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setNotifOpen((prev) => !prev)}
                aria-label="Notifications"
                className="relative rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl z-40 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'MARK_ALL_NOTIFICATIONS_READ' })}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#0F8B8D] hover:underline cursor-pointer"
                    >
                      <CheckCheck className="h-3 w-3" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {roleNotifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        You&apos;re all caught up!
                      </div>
                    ) : (
                      roleNotifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            dispatch({ type: 'MARK_NOTIFICATION_READ', payload: n.id });
                            setNotifOpen(false);
                            if (n.route) navigate(n.route);
                          }}
                          className={`w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer ${
                            !n.read ? 'bg-teal-50/40 dark:bg-teal-950/20' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            {!n.read && (
                              <span className="h-2 w-2 rounded-full bg-[#0F8B8D] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {n.detail}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Light / Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle light or dark mode"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <Badge tone="teal" dot>
              {session?.roleLabel || 'HR Admin'}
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
          <div key={`${company.id}-${location.pathname}`} className="animate-page-enter min-w-0">
            {children}
          </div>
        </main>
      </div>

      {/* Quick Jump Command Modal */}
      <Modal
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        title="Quick Jump"
        subtitle={`Navigate ${company.name} modules${canSeeEmployeesInSearch ? ' or employee records' : ''}`}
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
              placeholder="Type a module or employee name / ID..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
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
                      className="flex items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 px-3 py-2 text-left text-sm hover:border-[#0F8B8D]/50 hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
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
              <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
                {quickResults.emps.map((emp) => (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      navigate(`/employees?emp=${emp.id}`);
                      setPaletteOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <div>
                      <span className="font-mono text-xs font-semibold text-[#1F3A5F] dark:text-teal-300 mr-2">
                        {emp.id}
                      </span>
                      <span className="font-medium text-slate-900 dark:text-white">{emp.name}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 ml-2">
                        · {emp.department}
                      </span>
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
        message="This will clear all edits in localStorage across both demo companies and restore the original Oct–Dec 2026 seed dataset."
        confirmLabel="Reset demo data"
        confirmVariant="danger"
      />

      <Toast toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
