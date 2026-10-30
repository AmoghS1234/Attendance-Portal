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
          <thead className="bg-secondary/80 text-xs uppercase tracking-wider text-foreground/80 dark:text-foreground/90 font-bold border-b-2 border-border">
            <tr>
              {columns.map((col, i) => (
                <th key={i} className={`px-4 py-3 font-bold ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {data.map((item) => (
              <tr key={keyExtractor(item)} className="hover:bg-muted/50 transition-colors font-medium">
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
      <div className="px-4 py-3 border-t border-border text-xs font-semibold text-muted-foreground bg-secondary/40 flex items-center justify-between">
        <span>Showing <strong className="text-foreground">{data.length}</strong> {data.length === 1 ? 'record' : 'records'}</span>
        <span className="font-mono text-[11px] text-muted-foreground/80 uppercase tracking-wider">Institutional Records</span>
      </div>
    </div>
  )
}
