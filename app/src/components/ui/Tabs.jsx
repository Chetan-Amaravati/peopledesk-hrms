import React from 'react';

export function Tabs({ tabs = [], activeTab, onChange }) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1 border border-slate-200/60"
      role="tablist"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-sm font-medium transition-all duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F8B8D] ${
              isActive
                ? 'bg-white text-[#1F3A5F] shadow-sm ring-1 ring-slate-200/70'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                  isActive
                    ? 'bg-teal-50 text-[#0F8B8D]'
                    : 'bg-slate-200/70 text-slate-600'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
