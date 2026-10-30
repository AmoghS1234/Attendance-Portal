import type { ReactNode } from 'react'

export interface Column<T> {
  header: ReactNode
  accessor: (item: T) => ReactNode
  className?: string
}

interface DataTableProps<T> {
  data: T[]
  columns: Column<T>[]
  emptyMessage?: string
  keyExtractor: (item: T) => string
}

export default function DataTable<T>({ data, columns, emptyMessage = 'No records found', keyExtractor }: DataTableProps<T>) {
  if (data.length === 0) {
    return (
      <div className="p-12 text-center text-muted-foreground">
        <p className="text-sm">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden card-depth">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-foreground whitespace-nowrap">
          <thead className="bg-secondary/60 text-[11px] uppercase tracking-wider text-muted-foreground font-semibold border-b border-border">
            <tr>
              {columns.map((col, i) => (
                <th key={i} className={`px-4 py-3 font-semibold ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {data.map((item) => (
              <tr key={keyExtractor(item)} className="hover:bg-muted/40 transition-colors">
                {columns.map((col, i) => (
                  <td key={i} className={`px-4 py-3 ${col.className || ''}`}>
                    {col.accessor(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-2.5 border-t border-border text-xs text-muted-foreground bg-secondary/30 flex items-center justify-between">
        <span>Showing {data.length} {data.length === 1 ? 'entry' : 'entries'}</span>
        <span className="font-mono text-[11px] text-muted-foreground/70">Institutional Ledger</span>
      </div>
    </div>
  )
}
