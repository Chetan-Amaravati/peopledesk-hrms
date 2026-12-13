import React from 'react';

const VARIANTS = {
  primary:
    'bg-gradient-to-r from-[#0F8B8D] to-[#0D7A7C] text-white hover:from-[#0D7A7C] hover:to-[#0A6769] focus-visible:ring-[#0F8B8D] border border-transparent shadow-sm shadow-teal-900/15',
  navy:
    'bg-gradient-to-r from-[#1F3A5F] to-[#172C48] text-white hover:from-[#172C48] hover:to-[#112138] focus-visible:ring-[#1F3A5F] border border-transparent shadow-sm shadow-slate-900/15',
  secondary:
    'bg-white text-slate-700 hover:bg-slate-50 hover:border-slate-300 border border-slate-200/90 shadow-2xs focus-visible:ring-[#0F8B8D]',
  white:
    'bg-white text-[#1F3A5F] hover:bg-teal-50 border border-transparent shadow-sm focus-visible:ring-white',
  glass:
    'bg-white/12 text-white hover:bg-white/20 border border-white/20 hover:border-white/30 focus-visible:ring-white',
  danger:
    'bg-gradient-to-r from-red-600 to-red-700 text-white hover:from-red-700 hover:to-red-800 border border-transparent shadow-sm shadow-red-900/15 focus-visible:ring-red-600',
  ghost:
    'bg-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 border border-transparent focus-visible:ring-[#0F8B8D]',
};

const SIZES = {
  sm: 'px-2.5 py-1.5 text-xs',
  md: 'px-3.5 py-2 text-sm',
  lg: 'px-4.5 py-2.5 text-sm',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  disabled = false,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition-all duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${
        VARIANTS[variant] || VARIANTS.primary
      } ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
