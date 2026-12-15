import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merges Tailwind CSS utility classes without specificity conflicts.
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
