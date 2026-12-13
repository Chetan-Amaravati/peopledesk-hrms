import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Landmark,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext.jsx';
import { Badge, Button, Card } from '../components/ui/index.js';
import { formatCurrency } from '../lib/formatters.js';

export function SettingsPage() {
  const { state, dispatch } = useHrms();
  const [form, setForm] = useState(state.settings);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setForm(state.settings);
  }, [state.settings]);

  const updateNumber = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: Number(value) }));
  };

  const updateLeave = (type, value) => {
    setForm((prev) => ({
      ...prev,
      leaveEntitlement: {
        ...prev.leaveEntitlement,
        [type]: Number(value),
      },
    }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (form.salaryDivisor <= 0 || form.pfWageCeiling <= 0 || form.esiGrossCeiling <= 0) {
      setError('Divisor and statutory ceilings must be greater than 0.');
      return;
    }
    setError('');
    dispatch({ type: 'UPDATE_SETTINGS', payload: form });
    setSavedNotice('Settings saved and logged. Payroll & Attendance formulas now use these values.');
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 max-w-5xl">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/90 bg-amber-50/90 px-4 py-3 text-sm text-amber-900 shadow-xs">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            All statutory rates and ceilings drive live calculations in{' '}
            <code className="font-mono text-xs bg-amber-100/90 px-1.5 py-0.5 rounded">
              src/lib/
            </code>
            . Always verify statutory rules before real-world use.
          </span>
        </div>
        <Badge tone="amber" dot>
          Verify before real use
        </Badge>
      </div>

      {/* Live Effective Rule Strip */}
      <div className="grid grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active EPF Cap
          </div>
          <div className="mt-1 text-sm font-bold text-[#1F3A5F] tabular-nums">
            {(Number(form.pfEmployeeRate || 0) * 100).toFixed(0)}% on ≤ {formatCurrency(form.pfWageCeiling)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active ESIC Rule
          </div>
          <div className="mt-1 text-sm font-bold text-[#0F8B8D] tabular-nums">
            {(Number(form.esiEmployeeRate || 0) * 100).toFixed(2)}% / {(Number(form.esiEmployerRate || 0) * 100).toFixed(2)}% ≤ {formatCurrency(form.esiGrossCeiling)}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            PT Slab &amp; Divisor
          </div>
          <div className="mt-1 text-sm font-bold text-slate-900 tabular-nums">
            {formatCurrency(form.professionalTax)} ≥ {formatCurrency(form.professionalTaxThreshold)} · /{form.salaryDivisor}d
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-xs">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Attendance Target
          </div>
          <div className="mt-1 text-sm font-bold text-emerald-700 tabular-nums">
            {(Number(form.attendanceTarget || 0) * 100).toFixed(0)}% · Flag ≥ {form.absenteeismFlagAt}A / {form.lateFlagAt}LP
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 shadow-xs">
          <span className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {savedNotice}
          </span>
          <button
            type="button"
            onClick={() => setSavedNotice('')}
            className="text-xs font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Provident Fund */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#1F3A5F]" />
            Provident Fund (EPF)
          </span>
        }
        subtitle="Source: EPF Wage Ceiling Rs 25,000 effective 17-Sep-2026 (Gazette S.O. 5109(E))"
        action={<Badge tone="amber">Verify before real use</Badge>}
      >
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Employee PF Rate (decimal)
              </label>
              <span className="text-[11px] font-semibold text-[#0F8B8D] tabular-nums">
                {(Number(form.pfEmployeeRate || 0) * 100).toFixed(1)}%
              </span>
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={form.pfEmployeeRate}
              onChange={(e) => updateNumber('pfEmployeeRate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            <p className="mt-1 text-xs text-slate-500">Default 0.12 (12% of PF wage)</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Employer PF Rate (decimal)
              </label>
              <span className="text-[11px] font-semibold text-[#0F8B8D] tabular-nums">
                {(Number(form.pfEmployerRate || 0) * 100).toFixed(1)}%
              </span>
            </div>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1"
              value={form.pfEmployerRate}
              onChange={(e) => updateNumber('pfEmployerRate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            <p className="mt-1 text-xs text-slate-500">Default 0.12 (12% of PF wage)</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PF Wage Ceiling (Rs)
            </label>
            <input
              type="number"
              min="1"
              value={form.pfWageCeiling}
              onChange={(e) => updateNumber('pfWageCeiling', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            <p className="mt-1 text-xs text-slate-500">Caps earned basic for PF</p>
          </div>
        </div>
      </Card>

      {/* ESI */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#0F8B8D]" />
            Employee State Insurance (ESIC)
          </span>
        }
        subtitle="Source: ESIC Act statutory rates — applies when full-month gross <= ceiling"
        action={<Badge tone="amber">Verify before real use</Badge>}
      >
        <div className="grid grid-cols-3 gap-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Employee ESI Rate (decimal)
              </label>
              <span className="text-[11px] font-semibold text-[#0F8B8D] tabular-nums">
                {(Number(form.esiEmployeeRate || 0) * 100).toFixed(2)}%
              </span>
            </div>
            <input
              type="number"
              step="0.0005"
              min="0"
              max="1"
              value={form.esiEmployeeRate}
              onChange={(e) => updateNumber('esiEmployeeRate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            <p className="mt-1 text-xs text-slate-500">Default 0.0075 (0.75% rounded up)</p>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Employer ESI Rate (decimal)
              </label>
              <span className="text-[11px] font-semibold text-[#0F8B8D] tabular-nums">
                {(Number(form.esiEmployerRate || 0) * 100).toFixed(2)}%
              </span>
            </div>
            <input
              type="number"
              step="0.0005"
              min="0"
              max="1"
              value={form.esiEmployerRate}
              onChange={(e) => updateNumber('esiEmployerRate', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            <p className="mt-1 text-xs text-slate-500">Default 0.0325 (3.25% rounded up)</p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ESI Gross Ceiling (Rs)
            </label>
            <input
              type="number"
              min="1"
              value={form.esiGrossCeiling}
              onChange={(e) => updateNumber('esiGrossCeiling', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
            <p className="mt-1 text-xs text-slate-500">Default Rs 21,000 full-month gross</p>
          </div>
        </div>
      </Card>

      {/* Professional Tax & Proration */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <Landmark className="h-4 w-4 text-amber-600" />
            Professional Tax &amp; Proration
          </span>
        }
        subtitle="Source: State PT slab assumption (Karnataka Rs 200 if earned gross >= Rs 25,000)"
        action={<Badge tone="amber">Verify before real use</Badge>}
      >
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              PT Threshold (Rs)
            </label>
            <input
              type="number"
              min="0"
              value={form.professionalTaxThreshold}
              onChange={(e) => updateNumber('professionalTaxThreshold', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Professional Tax (Rs)
            </label>
            <input
              type="number"
              min="0"
              value={form.professionalTax}
              onChange={(e) => updateNumber('professionalTax', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Salary Day Divisor
            </label>
            <input
              type="number"
              min="1"
              max="31"
              value={form.salaryDivisor}
              onChange={(e) => updateNumber('salaryDivisor', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
        </div>
      </Card>

      {/* Attendance & Leave Policy */}
      <Card
        title={
          <span className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-[#0F8B8D]" />
            Attendance &amp; Leave Policy
          </span>
        }
        subtitle="Source: Company HR Operations handbook (November 2026 policy)"
        action={<Badge tone="amber">Verify before real use</Badge>}
      >
        <div className="grid grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Absenteeism Flag (&gt;= days)
            </label>
            <input
              type="number"
              min="1"
              value={form.absenteeismFlagAt}
              onChange={(e) => updateNumber('absenteeismFlagAt', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Late Marks Flag (&gt;= days)
            </label>
            <input
              type="number"
              min="1"
              value={form.lateFlagAt}
              onChange={(e) => updateNumber('lateFlagAt', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">
                Attendance Target (decimal)
              </label>
              <span className="text-[11px] font-semibold text-[#0F8B8D] tabular-nums">
                {(Number(form.attendanceTarget || 0) * 100).toFixed(0)}%
              </span>
            </div>
            <input
              type="number"
              step="0.05"
              min="0"
              max="1"
              value={form.attendanceTarget}
              onChange={(e) => updateNumber('attendanceTarget', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Casual Leave (CL) / Year
            </label>
            <input
              type="number"
              min="0"
              value={form.leaveEntitlement.CL}
              onChange={(e) => updateLeave('CL', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Sick Leave (SL) / Year
            </label>
            <input
              type="number"
              min="0"
              value={form.leaveEntitlement.SL}
              onChange={(e) => updateLeave('SL', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Earned Leave (EL) / Year
            </label>
            <input
              type="number"
              min="0"
              value={form.leaveEntitlement.EL}
              onChange={(e) => updateLeave('EL', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0F8B8D]"
            />
          </div>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg">
          <Save className="h-4 w-4" />
          Save Settings
        </Button>
      </div>
    </form>
  );
}
