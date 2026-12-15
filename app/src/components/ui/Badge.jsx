import React from 'react';
import { cn } from '../../lib/utils.js';

const TONES = {
  green: 'bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 ring-emerald-600/20 dark:ring-emerald-500/30',
  amber: 'bg-amber-50/90 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 ring-amber-600/20 dark:ring-amber-500/30',
  red: 'bg-red-50/90 dark:bg-red-950/50 text-red-700 dark:text-red-300 ring-red-600/20 dark:ring-red-500/30',
  grey: 'bg-slate-100/90 dark:bg-slate-800 text-slate-700 dark:text-slate-300 ring-slate-500/20 dark:ring-slate-600/40',
  teal: 'bg-teal-50/90 dark:bg-teal-950/50 text-[#0F8B8D] dark:text-teal-300 ring-teal-600/20 dark:ring-teal-500/30',
  navy: 'bg-slate-100/90 dark:bg-slate-800 text-[#1F3A5F] dark:text-slate-200 ring-[#1F3A5F]/20 dark:ring-slate-600/40',
};

const DOT_COLORS = {
  green: 'bg-emerald-500',
  amber: 'bg-amber-500',
  red: 'bg-red-500',
  grey: 'bg-slate-400',
  teal: 'bg-[#0F8B8D] dark:bg-teal-400',
  navy: 'bg-[#1F3A5F] dark:bg-slate-300',
};

export function Badge({ children, tone = 'grey', dot = false, className = '' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap transition-colors',
        TONES[tone] || TONES.grey,
        className
      )}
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
