import type { ReactNode } from 'react'

export interface Column<T> {
  header: string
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
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-foreground whitespace-nowrap bg-card border border-border rounded-xl overflow-hidden shadow-sm">
          <thead className="bg-secondary/50 text-xs uppercase text-muted-foreground font-semibold border-b border-border backdrop-blur-md">
            <tr>
              {columns.map((col, i) => (
                <th key={i} className={`px-6 py-4 ${col.className || ''}`}>
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((item) => (
              <tr key={keyExtractor(item)} className="border-b border-border hover:bg-muted/50 transition-colors">
                {columns.map((col, i) => (
                  <td key={i} className={`px-6 py-4 ${col.className || ''}`}>
                    {col.accessor(item)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="px-6 py-3 border border-t-0 border-border rounded-b-xl text-xs text-muted-foreground bg-secondary/20 backdrop-blur-md">
        {data.length} {data.length === 1 ? 'record' : 'records'}
      </div>
    </div>
  )
}
