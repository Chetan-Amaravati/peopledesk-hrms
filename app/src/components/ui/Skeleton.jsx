import React from 'react';
import { cn } from '../../lib/utils.js';

export function Skeleton({ className }) {
  return (
    <div
      className={cn(
        'animate-pulse rounded-xl bg-slate-200/80 dark:bg-slate-800/80',
        className
      )}
    />
  );
}
