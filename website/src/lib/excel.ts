import * as XLSX from 'xlsx'

interface AttendanceRow {
  usn: string
  name: string
  sessions: Record<string, boolean> // date string -> present/absent
  present: number
  total: number
  percentage: number
}

export function exportAttendanceExcel(
  rows: AttendanceRow[],
  sessionDates: string[],
  subjectName: string,
  subjectCode: string,
  className: string
) {
  const wb = XLSX.utils.book_new()

  // Header rows
  const headerData: (string | number)[][] = [
    ['Attendance Report'],
    [`Subject: ${subjectCode} — ${subjectName}`],
    [`Class: ${className}`],
    [`Generated: ${new Date().toLocaleDateString()}`],
    [], // Empty row
  ]

  // Column headers
  const colHeaders = ['#', 'USN', 'Name', ...sessionDates, 'Present', 'Total', '%']
  headerData.push(colHeaders)

  // Data rows
  rows.forEach((row, i) => {
    const rowData: (string | number)[] = [
      i + 1,
      row.usn,
      row.name,
      ...sessionDates.map(d => row.sessions[d] ? 'P' : 'A'),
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
    ...sessionDates.map(() => ({ wch: 8 })),
    { wch: 8 },  // Present
    { wch: 6 },  // Total
    { wch: 5 },  // %
  ]

  XLSX.utils.book_append_sheet(wb, ws, 'Attendance')

  const filename = `Attendance_${subjectCode}_${className}_${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(wb, filename)
}
