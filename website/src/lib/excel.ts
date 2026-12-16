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

export interface AttendanceExcelSubject {
  subjectName: string
  subjectCode: string
  className: string
  semester?: string
  academicYear?: string
  teacherName?: string
  department?: string
  rows: AttendanceRow[]
  sessions: ExcelSessionCol[]
}

/**
 * Builds standard Excel Array-of-Arrays (AOA) for an academic attendance register
 * following institutional college ledger formatting:
 * Line 1: Department (e.g. Department of Information Science & Engineering)
 * Line 2: Faculty / Teacher Name & Academic Year (e.g. 2026–27)
 * Line 3: Course Title, Course Code, Semester, Class / Section
 * Line 4: [Blank separator]
 * Line 5: Matrix Column Headers (#, USN, Name, Dates..., Present, Total, %)
 * Line 6..N: Enrolled Student rows with attendance status
 * Line N+1: Per-Session Total Present & Average Attendance
 */
export function buildSubjectSheetAoa(subject: AttendanceExcelSubject): {
  aoa: (string | number)[][]
  cols: { wch: number }[]
} {
  const dept = subject.department || 'Department of Information Science & Engineering'
  const teacher = subject.teacherName || 'Faculty Instructor'
  const year = subject.academicYear || '2026–27'
  const sem = subject.semester || '—'

  const aoa: (string | number)[][] = [
    // Line 1: Institutional Department
    [`Department: ${dept}`],
    // Line 2: Teacher name and Academic Year
    [`Faculty / Teacher Name: ${teacher}`, '', '', `Academic Year: ${year}`],
    // Line 3: Course Title, Course Code, Semester, Class / Section
    [
      `Course Title: ${subject.subjectName}`,
      '',
      `Course Code: ${subject.subjectCode}`,
      `Semester: ${sem}`,
      `Class / Section: ${subject.className}`,
    ],
    [], // Blank separator line before attendance table
    // Line 5: Column Headers
    ['#', 'USN', 'Student Name', ...subject.sessions.map((s) => s.label), 'Present', 'Total', '%'],
  ]

  // Student Attendance Data Rows
  subject.rows.forEach((row, i) => {
    const rowData: (string | number)[] = [
      i + 1,
      row.usn,
      row.name,
      ...subject.sessions.map((s) => {
        const status = row.sessions[s.id]
        if (status === null) return '—' // Exempt from this lab batch session
        return status ? 'P' : 'A'
      }),
      row.present,
      row.total,
      Math.round(row.percentage) + '%',
    ]
    aoa.push(rowData)
  })

  // Summary Row: Total Students Present per Session
  const sessionTotals = subject.sessions.map((s) => {
    return subject.rows.filter((r) => r.sessions[s.id] === true).length
  })
  const totalPresent = subject.rows.reduce((sum, r) => sum + r.present, 0)
  const totalEligible = subject.rows.reduce((sum, r) => sum + r.total, 0)
  const avgPct = totalEligible > 0 ? Math.round((totalPresent / totalEligible) * 100) : 0

  aoa.push([
    'Per-Session Total Present',
    '',
    '',
    ...sessionTotals,
    totalPresent,
    totalEligible,
    avgPct + '%',
  ])

  const cols = [
    { wch: 4 },  // #
    { wch: 14 }, // USN
    { wch: 25 }, // Name
    ...subject.sessions.map(() => ({ wch: 10 })),
    { wch: 9 },  // Present
    { wch: 7 },  // Total
    { wch: 6 },  // %
  ]

  return { aoa, cols }
}

export function exportAttendanceExcel(
  rowsOrSubject: AttendanceRow[] | AttendanceExcelSubject,
  sessions?: ExcelSessionCol[],
  subjectName?: string,
  subjectCode?: string,
  className?: string,
  teacherName?: string,
  academicYear?: string,
  semester?: string,
  department?: string
) {
  const wb = XLSX.utils.book_new()

  const subjectData: AttendanceExcelSubject = Array.isArray(rowsOrSubject)
    ? {
        rows: rowsOrSubject,
        sessions: sessions || [],
        subjectName: subjectName || 'Subject',
        subjectCode: subjectCode || 'SUBJ',
        className: className || 'Class',
        teacherName: teacherName || 'Faculty Instructor',
        academicYear: academicYear || '2026–27',
        semester: semester || '—',
        department: department || 'Department of Information Science & Engineering',
      }
    : rowsOrSubject

  const { aoa, cols } = buildSubjectSheetAoa(subjectData)
  const ws = XLSX.utils.aoa_to_sheet(aoa)
  ws['!cols'] = cols

  const sheetName = `${subjectData.subjectCode}`.replace(/[/\\?*[\]:]/g, '_').slice(0, 31)
  XLSX.utils.book_append_sheet(wb, ws, sheetName || 'Attendance')

  const cleanClass = subjectData.className.replace(/[/\\?*[\]:\s+]+/g, '_')
  const cleanYear = (subjectData.academicYear || '2026-27').replace(/[^a-zA-Z0-9]/g, '-')
  const filename = `Attendance_${subjectData.subjectCode}_${cleanClass}_AY${cleanYear}_${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(wb, filename)
}

/**
 * Mass Excel Export for ALL subjects a faculty teaches into a single consolidated file
 * Includes:
 * 1. "All Subjects (Combined)" sheet with all courses stacked, separated by 2 blank rows
 *    and repeating the teacher, academic year, course title, code, semester, and section.
 * 2. Dedicated individual sheet tabs for each course for focused analysis.
 */
export function exportAllSubjectsAttendanceExcel(
  subjects: AttendanceExcelSubject[],
  teacherName = 'Faculty Instructor',
  academicYear = '2026–27'
) {
  if (subjects.length === 0) return

  const wb = XLSX.utils.book_new()

  // 1. Consolidated Master Sheet (all subjects stacked with 2 lines gap)
  const consolidatedAoa: (string | number)[][] = []
  let maxSessionCount = 0

  subjects.forEach((subj, idx) => {
    const { aoa } = buildSubjectSheetAoa(subj)
    if (subj.sessions.length > maxSessionCount) {
      maxSessionCount = subj.sessions.length
    }

    aoa.forEach((row) => consolidatedAoa.push(row))

    // Leave 2 blank rows gap between each subject as requested
    if (idx < subjects.length - 1) {
      consolidatedAoa.push([])
      consolidatedAoa.push([])
    }
  })

  const consolidatedWs = XLSX.utils.aoa_to_sheet(consolidatedAoa)
  consolidatedWs['!cols'] = [
    { wch: 4 },
    { wch: 14 },
    { wch: 25 },
    ...Array(maxSessionCount).fill({ wch: 10 }),
    { wch: 9 },
    { wch: 7 },
    { wch: 6 },
  ]
  XLSX.utils.book_append_sheet(wb, consolidatedWs, 'All Subjects (Combined)')

  // 2. Individual Dedicated Sheet Tabs for each course
  const usedSheetNames = new Set(['All Subjects (Combined)'])
  subjects.forEach((subj) => {
    const { aoa, cols } = buildSubjectSheetAoa(subj)
    const ws = XLSX.utils.aoa_to_sheet(aoa)
    ws['!cols'] = cols

    const baseName = `${subj.subjectCode} (${subj.className})`.replace(/[/\\?*[\]:]/g, '_').slice(0, 31)
    let candidate = baseName
    let count = 1
    while (usedSheetNames.has(candidate)) {
      candidate = `${baseName.slice(0, 26)}_${count}`
      count++
    }
    usedSheetNames.add(candidate)
    XLSX.utils.book_append_sheet(wb, ws, candidate)
  })

  const cleanTeacher = teacherName.replace(/[/\\?*[\]:\s+]+/g, '_')
  const cleanYear = academicYear.replace(/[^a-zA-Z0-9]/g, '-')
  const filename = `Attendance_All_Subjects_${cleanTeacher}_AY${cleanYear}_${new Date().toISOString().split('T')[0]}.xlsx`
  XLSX.writeFile(wb, filename)
}

import type { StudentInput } from '../services/students'

export interface ParsedStudentItem {
  usn: string
  name: string
  class_id: string | null
  className?: string
  sub_batch_id: string | null
  subBatchName?: string
  isValid: boolean
  error?: string
}

export interface ParsedStudentResult {
  fileName: string
  totalRows: number
  validStudents: StudentInput[]
  previewRows: ParsedStudentItem[]
  errors: string[]
}

export async function parseStudentSpreadsheet(
  file: File,
  targetClassId: string,
  classes: { id: string; name: string }[],
  subBatches: { id: string; name: string; class_id: string }[]
): Promise<ParsedStudentResult> {
  const buffer = await file.arrayBuffer()
  const wb = XLSX.read(buffer, { type: 'array' })
  const sheetName = wb.SheetNames[0]
  if (!sheetName) {
    throw new Error('Spreadsheet has no sheets.')
  }
  const ws = wb.Sheets[sheetName]
  const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(ws, { defval: '' })

  if (rawRows.length === 0) {
    throw new Error('Spreadsheet has no data rows.')
  }

  const validStudents: StudentInput[] = []
  const previewRows: ParsedStudentItem[] = []
  const errors: string[] = []

  const defaultClass = classes.find(c => c.id === targetClassId)
  const seenUsns = new Set<string>()
  const usnFormatRegex = /^[A-Z0-9\-_/]{3,25}$/

  rawRows.forEach((row, idx) => {
    const entries = Object.entries(row)
    let rawUsn = ''
    let rawName = ''
    let rawClass = ''
    let rawBatch = ''

    for (const [k, v] of entries) {
      const key = k.trim().toLowerCase()
      const val = String(v ?? '').trim()
      if (/^(usn|roll|roll\s*no|roll\s*number|reg\s*no|registration|student\s*id|id)$/i.test(key)) {
        rawUsn = val
      } else if (/^(name|student\s*name|full\s*name|candidate\s*name)$/i.test(key)) {
        rawName = val
      } else if (/^(class|section|class\s*name|grade|department|branch)$/i.test(key)) {
        rawClass = val
      } else if (/^(batch|sub\s*batch|sub-batch|lab\s*batch|group|practical)$/i.test(key)) {
        rawBatch = val
      }
    }

    // Positional fallback if headers didn't match
    if (!rawUsn && entries[0]) rawUsn = String(entries[0][1] ?? '').trim()
    if (!rawName && entries[1]) rawName = String(entries[1][1] ?? '').trim()

    const cleanUsn = rawUsn.toUpperCase().trim()
    const cleanName = rawName.trim()

    if (!cleanUsn && !cleanName) {
      return // skip completely blank row
    }

    let isValid = true
    let rowError: string | undefined

    if (!cleanUsn) {
      isValid = false
      rowError = `Row ${idx + 2}: Missing USN`
    } else if (!usnFormatRegex.test(cleanUsn)) {
      isValid = false
      rowError = `Row ${idx + 2}: Invalid USN format "${cleanUsn}"`
    } else if (seenUsns.has(cleanUsn)) {
      isValid = false
      rowError = `Row ${idx + 2}: Duplicate USN "${cleanUsn}"`
    } else if (!cleanName) {
      isValid = false
      rowError = `Row ${idx + 2}: Missing Student Name`
    }

    if (cleanUsn) seenUsns.add(cleanUsn)

    // Determine Class ID
    let resolvedClassId: string | null = null
    let resolvedClassName: string | undefined

    if (targetClassId && targetClassId !== '__FILE__') {
      resolvedClassId = targetClassId
      resolvedClassName = defaultClass?.name
    } else if (rawClass) {
      const match = classes.find(c => c.name.toLowerCase() === rawClass.toLowerCase())
      if (match) {
        resolvedClassId = match.id
        resolvedClassName = match.name
      } else {
        resolvedClassName = `${rawClass} (Unknown)`
        isValid = false
        if (!rowError) rowError = `Row ${idx + 2}: Unknown class "${rawClass}"`
      }
    }

    // Determine Sub-Batch ID if batch column is present (exact / token match, never substring match like A1 -> A10)
    let resolvedSubBatchId: string | null = null
    let resolvedSubBatchName: string | undefined

    if (rawBatch) {
      const normalizedTarget = rawBatch.trim().toLowerCase()
      const escapedTarget = normalizedTarget.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const suffixRegex = new RegExp(`(?:^|\\s)${escapedTarget}$`, 'i')
      const matchBatch = subBatches.find(sb => {
        const matchesClass = resolvedClassId ? sb.class_id === resolvedClassId : true
        if (!matchesClass) return false
        const sbName = sb.name.trim().toLowerCase()
        return sbName === normalizedTarget || sbName === `batch ${normalizedTarget}` || suffixRegex.test(sbName)
      })
      if (matchBatch) {
        resolvedSubBatchId = matchBatch.id
        resolvedSubBatchName = matchBatch.name
      } else {
        resolvedSubBatchName = `${rawBatch} (Unknown)`
        isValid = false
        if (!rowError) rowError = `Row ${idx + 2}: Unknown batch "${rawBatch}"`
      }
    }

    if (isValid) {
      validStudents.push({
        usn: cleanUsn,
        name: cleanName,
        class_id: resolvedClassId,
        sub_batch_id: resolvedSubBatchId,
      })
    } else if (rowError) {
      errors.push(rowError)
    }

    previewRows.push({
      usn: cleanUsn || '—',
      name: cleanName || '—',
      class_id: resolvedClassId,
      className: resolvedClassName,
      sub_batch_id: resolvedSubBatchId,
      subBatchName: resolvedSubBatchName,
      isValid,
      error: rowError,
    })
  })

  return {
    fileName: file.name,
    totalRows: previewRows.length,
    validStudents,
    previewRows,
    errors,
  }
}

export function downloadSampleStudentSpreadsheet(format: 'csv' | 'xlsx' = 'xlsx') {
  const sampleData = [
    { 'USN': '1RV22CS001', 'Name': 'Aarav Sharma', 'Class': 'ISE-5A', 'Batch': 'Batch A1' },
    { 'USN': '1RV22CS002', 'Name': 'Diya Patel', 'Class': 'ISE-5A', 'Batch': 'Batch A1' },
    { 'USN': '1RV22CS003', 'Name': 'Karthik Reddy', 'Class': 'ISE-5B', 'Batch': '' },
    { 'USN': '1RV22CS004', 'Name': 'Ananya Gupta', 'Class': '', 'Batch': '' },
  ]

  const wb = XLSX.utils.book_new()
  const ws = XLSX.utils.json_to_sheet(sampleData)
  ws['!cols'] = [{ wch: 15 }, { wch: 22 }, { wch: 12 }, { wch: 12 }]
  XLSX.utils.book_append_sheet(wb, ws, 'Students')

  const fileName = `sample_students_roster.${format}`
  if (format === 'csv') {
    XLSX.writeFile(wb, fileName, { bookType: 'csv' })
  } else {
    XLSX.writeFile(wb, fileName, { bookType: 'xlsx' })
  }
}
