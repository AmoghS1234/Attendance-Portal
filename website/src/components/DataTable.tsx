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
      <div className="p-12 text-center text-zinc-400">
        <p className="text-sm">{emptyMessage}</p>
      </div>
    )
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-zinc-300 whitespace-nowrap">
          <thead className="bg-white/5 text-xs uppercase text-zinc-400 font-semibold border-b border-white/10 backdrop-blur-md">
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
              <tr key={keyExtractor(item)} className="border-b border-white/5 hover:bg-white/5 transition-colors">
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
      <div className="px-6 py-3 border-t border-white/5 text-xs text-zinc-500 bg-white/5 backdrop-blur-md">
        {data.length} {data.length === 1 ? 'record' : 'records'}
      </div>
    </div>
  )
}
