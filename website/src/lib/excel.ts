import * as XLSX from 'xlsx'

export interface AttendanceRow {
  usn: string
  name: string
  sessions: Record<string, boolean | null> // null means exempt (session was for another sub-batch)
  present: number
  total: number
  percentage: number
}

export interface ExcelSessionCol {
  id: string
  label: string
}

export function exportAttendanceExcel(
  rows: AttendanceRow[],
  sessions: ExcelSessionCol[],
  subjectName: string,
  subjectCode: string,
  className: string
) {
  const wb = XLSX.utils.book_new()

  // Header rows
  const headerData: (string | number)[][] = [
    ['Attendance Report'],
    [`Subject: ${subjectCode} — ${subjectName}`],
    [`Class / Batches: ${className}`],
    [`Generated: ${new Date().toLocaleDateString()}`],
    [], // Empty row
  ]

  // Column headers
  const colHeaders = ['#', 'USN', 'Name', ...sessions.map((s) => s.label), 'Present', 'Total', '%']
  headerData.push(colHeaders)

  // Data rows
  rows.forEach((row, i) => {
    const rowData: (string | number)[] = [
      i + 1,
      row.usn,
      row.name,
      ...sessions.map((s) => {
        const status = row.sessions[s.id]
        if (status === null) return '—' // Exempt
        return status ? 'P' : 'A'
      }),
      row.present,
      row.total,
      Math.round(row.percentage),
    ]
    headerData.push(rowData)
  })

  const ws = XLSX.utils.aoa_to_sheet(headerData)

  // Set column widths
  ws['!cols'] = [
    { wch: 4 },  // #
    { wch: 14 }, // USN
    { wch: 22 }, // Name
    ...sessions.map(() => ({ wch: 10 })),
    { wch: 8 },  // Present
    { wch: 6 },  // Total
    { wch: 5 },  // %
  ]

  XLSX.utils.book_append_sheet(wb, ws, 'Attendance')

  const filename = `Attendance_${subjectCode}_${className}_${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(wb, filename)
}
