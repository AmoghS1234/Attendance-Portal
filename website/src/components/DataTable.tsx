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
      <div className="p-12 text-center text-slate-400">
        <p className="text-sm">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm text-slate-300 whitespace-nowrap">
        <thead className="bg-slate-900/50 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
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
            <tr key={keyExtractor(item)} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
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
  )
}
