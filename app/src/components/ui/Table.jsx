import React from 'react';

export function Table({
  columns = [],
  data = [],
  keyField = 'id',
  onRowClick,
  emptyMessage = 'No records found.',
  footer,
  compact = false,
}) {
  const thPad = compact ? 'px-2 py-2.5' : 'px-4 py-3';
  const tdPad = compact ? 'px-2 py-2.5 text-[13px]' : 'px-4 py-3';

  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200/80 bg-white">
      <table className="w-full text-left border-collapse text-sm">
        <thead>
          <tr className="bg-slate-50/90 border-b border-slate-200/90">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`${thPad} text-[11px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap ${
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                    ? 'text-center'
                    : 'text-left'
                } ${col.headerClassName || ''}`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-10 text-center text-sm text-slate-500"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, idx) => (
              <tr
                key={row[keyField] ?? idx}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`group transition-colors duration-150 ${
                  onRowClick
                    ? 'hover:bg-teal-50/50 cursor-pointer'
                    : 'hover:bg-slate-50/80'
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`${tdPad} text-slate-700 ${
                      col.align === 'right'
                        ? 'text-right tabular-nums'
                        : col.align === 'center'
                        ? 'text-center'
                        : 'text-left'
                    } ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {footer && (
          <tfoot className="bg-slate-50/95 border-t-2 border-slate-200 font-semibold text-slate-900">
            {footer}
          </tfoot>
        )}
      </table>
    </div>
  );
}
