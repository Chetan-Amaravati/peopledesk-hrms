import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';

const TONE_MAP = {
  teal: {
    icon: 'bg-teal-50 text-[#0F8B8D] ring-teal-600/15',
    accent: 'from-[#0F8B8D] to-teal-400',
  },
  navy: {
    icon: 'bg-slate-100 text-[#1F3A5F] ring-[#1F3A5F]/15',
    accent: 'from-[#1F3A5F] to-slate-500',
  },
  amber: {
    icon: 'bg-amber-50 text-amber-600 ring-amber-600/15',
    accent: 'from-amber-500 to-amber-300',
  },
  red: {
    icon: 'bg-red-50 text-red-600 ring-red-600/15',
    accent: 'from-red-500 to-rose-400',
  },
  green: {
    icon: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
    accent: 'from-emerald-500 to-teal-400',
  },
};

export function StatCard({ label, value, subtext, icon: Icon, tone = 'teal', to }) {
  const styles = TONE_MAP[tone] || TONE_MAP.teal;

  const content = (
    <div
      className={`group relative overflow-hidden bg-white rounded-2xl border border-slate-200/80 p-4.5 shadow-[0_1px_2px_rgba(15,23,42,0.03),0_8px_24px_-10px_rgba(15,23,42,0.08)] transition-all duration-200 ${
        to
          ? 'hover:-translate-y-0.5 hover:shadow-md hover:border-[#0F8B8D]/40 cursor-pointer'
          : 'hover:shadow-md'
      }`}
    >
      <div
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${styles.accent} opacity-85`}
      />
      <div className="flex items-start justify-between gap-3 pt-0.5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500 leading-snug flex items-center gap-1">
            <span>{label}</span>
            {to && (
              <ArrowUpRight className="h-3 w-3 shrink-0 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all text-[#0F8B8D]" />
            )}
          </p>
          <p className="mt-2 text-xl xl:text-2xl font-bold text-slate-900 tracking-tight tabular-nums whitespace-nowrap">
            {value}
          </p>
          {subtext && (
            <p className="mt-1.5 text-xs text-slate-500 leading-snug">{subtext}</p>
          )}
        </div>
        {Icon && (
          <div
            className={`rounded-xl p-2.5 shrink-0 ring-1 ring-inset transition-transform duration-200 group-hover:scale-105 ${styles.icon}`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="block focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F8B8D] rounded-2xl">
        {content}
      </Link>
    );
  }
  return content;
}
