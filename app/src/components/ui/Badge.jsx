import React from 'react';

const TONES = {
  green: 'bg-emerald-50/90 text-emerald-700 ring-emerald-600/20',
  amber: 'bg-amber-50/90 text-amber-700 ring-amber-600/20',
  red: 'bg-red-50/90 text-red-700 ring-red-600/20',
  grey: 'bg-slate-100/90 text-slate-700 ring-slate-500/20',
  teal: 'bg-teal-50/90 text-[#0F8B8D] ring-teal-600/20',
  navy: 'bg-slate-100/90 text-[#1F3A5F] ring-[#1F3A5F]/20',
};

const DOT_COLORS = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  grey: 'bg-slate-400',
  teal: 'bg-[#0F8B8D]',
  navy: 'bg-[#1F3A5F]',
};

export function Badge({ children, tone = 'grey', dot = false, className = '' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap transition-colors ${
        TONES[tone] || TONES.grey
      } ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${DOT_COLORS[tone] || DOT_COLORS.grey}`}
        />
      )}
      {children}
    </span>
  );
}
