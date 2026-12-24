import { EmptyState } from './States';

export function DataTable({ columns, data, keyField = 'id', emptyTitle = 'No records found', emptyDescription, onRowClick }) {
  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b br-border bg-[var(--bg-subtle)]/50">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider br-text-muted whitespace-nowrap ${
                  col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                }`}
              >
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y br-border">
          {data.map((row) => (
            <tr
              key={row[keyField]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`transition-colors ${
                onRowClick ? 'hover:bg-[var(--bg-hover)] cursor-pointer' : 'hover:bg-[var(--bg-subtle)]/35'
              }`}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 text-sm br-text-primary align-middle ${
                    col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                  } ${col.className || ''}`}
                >
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
