import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Monitor,
  Moon,
  Sun,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { Button } from '../components/ui/index.js';

export function LoginPage() {
  const {
    session,
    companiesList,
    demoAccounts,
    loginWithCredentials,
    loginDemoRole,
  } = useHrms();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [selectedCompanyId, setSelectedCompanyId] = useState('comp_nexacore');
  const [email, setEmail] = useState('hr@nexacore.demo');
  const [password, setPassword] = useState('demo123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isTooNarrow, setIsTooNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 1100 : false
  );

  useEffect(() => {
    if (session) navigate('/', { replace: true });
  }, [session, navigate]);

  useEffect(() => {
    const onResize = () => setIsTooNarrow(window.innerWidth < 1100);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const selectedCompany =
    companiesList.find((c) => c.id === selectedCompanyId) || companiesList[0];
  const companyAccounts = demoAccounts.filter(
    (a) => a.companyId === selectedCompanyId
  );

  const handleSelectCompany = (compId) => {
    setSelectedCompanyId(compId);
    const hrAcc = demoAccounts.find(
      (a) => a.companyId === compId && a.role === 'hr_admin'
    );
    if (hrAcc) {
      setEmail(hrAcc.email);
      setPassword(hrAcc.password);
    }
    setError('');
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const res = loginWithCredentials(email, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    navigate('/', { replace: true });
  };

  const handleOneClickRole = (role) => {
    const res = loginDemoRole(selectedCompanyId, role);
    if (res.ok) {
      navigate('/', { replace: true });
    }
  };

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
            PeopleDesk HRMS is designed for desktop screens (1280px and above). Please open it on a computer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F7FA] dark:bg-[#0B1120] flex flex-col justify-between px-8 py-4">
      {/* Minimal Header */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#1F3A5F] to-[#0F8B8D] text-white flex items-center justify-center font-bold text-xs shadow-sm">
            PD
          </div>
          <span className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
            PeopleDesk
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-full px-2.5 py-0.5">
            HRMS Demo
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label="Toggle light or dark mode"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" />
              Light
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#1F3A5F]" />
              Dark
            </>
          )}
        </button>
      </header>

      {/* Centered Clean SaaS Login Card */}
      <main className="flex-1 flex items-center justify-center py-3">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="w-full max-w-[460px] rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.16)] p-6 space-y-4"
        >
          {/* Heading */}
          <div className="text-center space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0F8B8D] dark:text-teal-300 bg-teal-50/80 dark:bg-teal-950/50 border border-teal-200/60 dark:border-teal-800/60 rounded-full px-3 py-0.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0F8B8D]" />
              Demo Login · Dummy Data Only
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight pt-1">
              Sign in to PeopleDesk
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a client company workspace and choose a role to explore.
            </p>
          </div>

          {/* Clean Segmented Company Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-800/80 p-1 border border-slate-200/60 dark:border-slate-700/80">
            {companiesList.map((comp) => {
              const active = comp.id === selectedCompanyId;
              return (
                <button
                  key={comp.id}
                  type="button"
                  onClick={() => handleSelectCompany(comp.id)}
                  className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs ring-1 ring-slate-200/80 dark:ring-slate-700'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: comp.accentColor }}
                  />
                  <span className="truncate">{comp.name.split(' ')[0]}</span>
                  <span className="text-[11px] font-normal text-slate-400">
                    ({comp.employeeCount})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Standard Email + Password Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 px-3.5 py-2 text-xs text-red-700 dark:text-red-300">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="demo-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Email
              </label>
              <input
                id="demo-email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="demo-password"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <span className="text-[11px] font-mono text-slate-400">
                  demo123
                </span>
              </div>
              <div className="relative">
                <input
                  id="demo-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/80 text-sm text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0F8B8D] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" size="lg" className="w-full">
              Sign in to {selectedCompany?.name.split(' ')[0]}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          {/* Compact One-Click Demo Role Grid */}
          <div className="space-y-3 pt-1">
            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200/80 dark:border-slate-800 w-full" />
              <span className="bg-white dark:bg-slate-900 px-3 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Or quick launch a role
              </span>
              <div className="border-t border-slate-200/80 dark:border-slate-800 w-full" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {companyAccounts.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => handleOneClickRole(acc.role)}
                  className="group flex items-center justify-between rounded-xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 px-3 py-2 text-left hover:border-[#0F8B8D] hover:bg-teal-50/40 dark:hover:bg-teal-950/30 transition-all cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      {acc.roleLabel}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {acc.name}
                    </div>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-[#0F8B8D] group-hover:translate-x-0.5 transition-all shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </motion.div>
      </main>

      {/* Subtle Footer */}
      <footer className="max-w-5xl w-full mx-auto text-center text-[11px] text-slate-400">
        {selectedCompany?.name} · {selectedCompany?.city} · Saved locally in your browser with real-time tab sync
      </footer>
    </div>
  );
}
