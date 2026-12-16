import { useEffect, useState, useCallback, useMemo } from 'react'
import { attendanceService } from '../services/attendance'
import type { SubjectOption, AttendanceMatrix, AttendanceStudent } from '../services/attendance'
import { 
  exportAttendanceExcel, 
  exportAllSubjectsAttendanceExcel,
  type AttendanceExcelSubject,
  type AttendanceRow,
  type ExcelSessionCol 
} from '../lib/excel'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

export interface StudentAttendanceStat extends AttendanceStudent {
  present: number
  total: number
  percentage: number
  isDefaulter: boolean
}

export interface SubjectPrintData {
  subject: SubjectOption
  matrix: AttendanceMatrix
  stats: StudentAttendanceStat[]
  sessionTotals: number[]
  className: string
  semester: string
  department: string
  teacherName: string
  totalStudents: number
  totalSessions: number
  classAverage: number | null
}

export function getAcademicYear(date = new Date()): string {
  const year = date.getFullYear()
  const month = date.getMonth() + 1
  const startYear = month >= 7 ? year : year - 1
  const endYear = startYear + 1
  const shortStart = String(startYear).slice(-2)
  const shortEnd = String(endYear).slice(-2)
  return `20${shortStart}–${shortEnd} (${shortStart}-${shortEnd})`
}

export function getSemesterFromClass(className?: string): string {
  if (!className) return '—'
  const match = className.match(/(\d+)/)
  if (match) {
    const sem = match[1]
    const suffixes: Record<string, string> = {
      '1': '1st', '2': '2nd', '3': '3rd', '4': '4th',
      '5': '5th', '6': '6th', '7': '7th', '8': '8th'
    }
    return `${suffixes[sem] || `${sem}th`} Sem`
  }
  return '—'
}

export function getDepartmentFromClass(
  className?: string,
  subjectCode?: string,
  sampleUsn?: string
): string {
  const combined = `${className || ''} ${subjectCode || ''} ${sampleUsn || ''}`.toUpperCase()

  if (combined.includes('ISE') || combined.includes(' IS ') || /IS\d/.test(combined) || combined.startsWith('IS')) {
    return 'Department of Information Science & Engineering'
  }
  if (combined.includes('CSE') || combined.includes('CS') || /CS\d/.test(combined)) {
    return 'Department of Computer Science & Engineering'
  }
  if (combined.includes('ECE') || combined.includes('EC') || /EC\d/.test(combined)) {
    return 'Department of Electronics & Communication Engineering'
  }
  if (combined.includes('EEE') || combined.includes('EE') || /EE\d/.test(combined)) {
    return 'Department of Electrical & Electronics Engineering'
  }
  if (combined.includes('MECH') || combined.includes('ME') || /ME\d/.test(combined)) {
    return 'Department of Mechanical Engineering'
  }
  if (combined.includes('CIVIL') || combined.includes('CV') || /CV\d/.test(combined)) {
    return 'Department of Civil Engineering'
  }
  if (combined.includes('AIML') || combined.includes('AI')) {
    return 'Department of Artificial Intelligence & Machine Learning'
  }
  if (combined.includes('AIDS') || combined.includes('DATA SCIENCE')) {
    return 'Department of Data Science & Artificial Intelligence'
  }

  // Sensible institutional default
  return 'Department of Information Science & Engineering'
}

export function formatSubjectClassNames(sub?: SubjectOption | null): string {
  if (!sub) return '—'
  const scNames = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) as string[] || []
  const all = sub.classes?.name ? [sub.classes.name, ...scNames] : scNames
  const unique = Array.from(new Set(all))
  return unique.length > 0 ? unique.join(' + ') : '—'
}

function transformMatrixToExcelSubject(
  subject: SubjectOption,
  matrix: AttendanceMatrix,
  defaultTeacherName: string,
  academicYear: string
): AttendanceExcelSubject {
  const dateCounts: Record<string, number> = {}
  matrix.sessions.forEach((s) => {
    dateCounts[s.date] = (dateCounts[s.date] || 0) + 1
  })

  const dateSeen: Record<string, number> = {}
  const sessionCols: ExcelSessionCol[] = matrix.sessions.map((sess) => {
    let label = sess.date
    if (dateCounts[sess.date] > 1) {
      dateSeen[sess.date] = (dateSeen[sess.date] || 0) + 1
      label = `${sess.date} (S${dateSeen[sess.date]})`
    }
    return { id: sess.id, label }
  })

  const rows: AttendanceRow[] = matrix.students.map((student) => {
    const applicableSessions = matrix.sessions.filter(
      (s) => !s.sub_batch_id || s.sub_batch_id === student.sub_batch_id
    )
    const sessions: Record<string, boolean | null> = {}
    matrix.sessions.forEach((sess) => {
      const isApplicable = !sess.sub_batch_id || sess.sub_batch_id === student.sub_batch_id
      if (!isApplicable) {
        sessions[sess.id] = null
      } else {
        sessions[sess.id] = matrix.records[sess.id]?.has(student.usn) || false
      }
    })
    const present = applicableSessions.filter((s) => matrix.records[s.id]?.has(student.usn)).length
    const total = applicableSessions.length
    return {
      usn: student.usn,
      name: student.name,
      sessions,
      present,
      total,
      percentage: total > 0 ? (present / total) * 100 : 0,
    }
  })

  const className = formatSubjectClassNames(subject)
  const semester = getSemesterFromClass(className)
  const sampleUsn = matrix.students[0]?.usn
  const department = getDepartmentFromClass(className, subject.code, sampleUsn)
  const teacherName = subject.users?.name || defaultTeacherName || 'Faculty Instructor'

  return {
    subjectName: subject.name,
    subjectCode: subject.code,
    className,
    semester,
    department,
    academicYear,
    teacherName,
    rows,
    sessions: sessionCols,
  }
}

export function useAttendanceBook() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()

  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [selectedSubject, setSelectedSubject] = useState<string>('')
  const [matrix, setMatrix] = useState<AttendanceMatrix | null>(null)
  const [loading, setLoading] = useState(true)
  const [matrixLoading, setMatrixLoading] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [showDefaultersOnly, setShowDefaultersOnly] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedBatchFilter, setSelectedBatchFilter] = useState('ALL')
  const [toggling, setToggling] = useState<string | null>(null) // "sessionId-usn"

  // Mass Export and Multi-Subject Print States
  const [isExportingAll, setIsExportingAll] = useState(false)
  const [isPreparingAllPrint, setIsPreparingAllPrint] = useState(false)
  const [isPrintingAll, setIsPrintingAll] = useState(false)
  const [allSubjectsMatrices, setAllSubjectsMatrices] = useState<SubjectPrintData[]>([])

  const loadSubjects = useCallback(async () => {
    try {
      const { data, error } = await attendanceService.getSubjects()
      if (error) {
        toast.error('Failed to load subjects: ' + error.message)
        return
      }
      if (data && data.length > 0) {
        setSubjects(data as unknown as SubjectOption[])
        setSelectedSubject((prev) => prev || data[0].id)
      }
    } catch (err: unknown) {
      toast.error('Failed to load subjects: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadSubjects()
    })
  }, [loadSubjects])

  useEffect(() => {
    if (!selectedSubject) return
    const currentSub = subjects.find((s) => s.id === selectedSubject)
    if (!currentSub) return

    let isMounted = true
    Promise.resolve().then(async () => {
      if (!isMounted) return
      setMatrixLoading(true)
      try {
        const res = await attendanceService.getMatrix(currentSub)
        if (isMounted) setMatrix(res)
      } catch (err: unknown) {
        if (isMounted) {
          toast.error('Failed to load attendance matrix: ' + (err instanceof Error ? err.message : String(err)))
        }
      } finally {
        if (isMounted) setMatrixLoading(false)
      }
    })

    return () => {
      isMounted = false
    }
  }, [selectedSubject, subjects, toast])

  const toggleAttendance = useCallback(async (sessionId: string, usn: string) => {
    if (!matrix) return
    const key = `${sessionId}-${usn}`
    setToggling(key)

    const isPresent = matrix.records[sessionId]?.has(usn)

    try {
      if (isPresent) {
        const { data, error } = await attendanceService.removeAttendance(sessionId, usn)
        if (error) {
          toast.error(error.message)
        } else if (!data || data.length === 0) {
          toast.error("Action blocked: Could not update the database (check RLS policies).")
        } else {
          setMatrix((prev) => {
            if (!prev) return prev
            const newRecords = { ...prev.records }
            const newSet = new Set(newRecords[sessionId])
            newSet.delete(usn)
            newRecords[sessionId] = newSet
            return { ...prev, records: newRecords }
          })
          toast.info(`Marked ${usn} absent`)
          auditService.logAction('ATTENDANCE_OVERRIDE', 'attendance', sessionId, {
            usn,
            old_status: 'present',
            new_status: 'absent',
            subject_id: selectedSubject,
          })
        }
      } else {
        const { data, error } = await attendanceService.addAttendance(sessionId, usn)
        if (error) {
          toast.error(error.message)
        } else if (!data || data.length === 0) {
          toast.error("Action blocked: Could not update the database (check RLS policies).")
        } else {
          setMatrix((prev) => {
            if (!prev) return prev
            const newRecords = { ...prev.records }
            if (!newRecords[sessionId]) newRecords[sessionId] = new Set()
            const newSet = new Set(newRecords[sessionId])
            newSet.add(usn)
            newRecords[sessionId] = newSet
            return { ...prev, records: newRecords }
          })
          toast.success(`Marked ${usn} present`)
          auditService.logAction('ATTENDANCE_OVERRIDE', 'attendance', sessionId, {
            usn,
            old_status: 'absent',
            new_status: 'present',
            subject_id: selectedSubject,
          })
        }
      }
    } finally {
      setToggling(null)
    }
  }, [matrix, selectedSubject, toast])

  const refreshMatrix = useCallback(async () => {
    if (!selectedSubject) return
    const currentSub = subjects.find((s) => s.id === selectedSubject)
    if (!currentSub) return

    setMatrixLoading(true)
    try {
      const res = await attendanceService.getMatrix(currentSub)
      setMatrix(res)
    } catch (err: unknown) {
      toast.error('Failed to refresh attendance register: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setMatrixLoading(false)
    }
  }, [selectedSubject, subjects, toast])

  const deleteSession = useCallback(async (sessionId: string) => {
    const confirmed = await confirm({
      title: 'Delete Attendance Session',
      message: 'Are you sure you want to permanently delete this session? All student attendance records for this session will be permanently removed.',
      confirmText: 'Delete Session',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await attendanceService.deleteSession(sessionId)
    if (error) {
      toast.error('Failed to delete session: ' + error.message)
    } else {
      toast.success('Session deleted successfully')
      auditService.logAction('SESSION_DELETED', 'session', sessionId, {
        subject_id: selectedSubject,
      })
      refreshMatrix()
    }
  }, [confirm, selectedSubject, refreshMatrix, toast])

  const recordSession = useCallback(async (subBatchId?: string | null, dateStr?: string): Promise<boolean> => {
    if (!selectedSubject) return false
    const { error } = await attendanceService.createRecordedSession(
      selectedSubject,
      subBatchId || null,
      dateStr
    )
    if (error) {
      toast.error('Failed to record session: ' + error.message)
      return false
    } else {
      toast.success('Session recorded in register. You can now mark attendance.')
      auditService.logAction('SESSION_RECORDED', 'session', null, {
        subject_id: selectedSubject,
        sub_batch_id: subBatchId || null,
      })
      refreshMatrix()
      return true
    }
  }, [selectedSubject, refreshMatrix, toast])

  const exportExcel = useCallback(async (mode: 'current' | 'all' = 'current') => {
    if (mode === 'all') {
      if (subjects.length === 0) {
        toast.info('No courses found to export')
        return
      }
      setIsExportingAll(true)
      try {
        const ay = getAcademicYear()
        const defaultTeacher = user?.name || 'Faculty Instructor'
        const allData = await Promise.all(
          subjects.map(async (subj) => {
            const m = await attendanceService.getMatrix(subj)
            return transformMatrixToExcelSubject(subj, m, defaultTeacher, ay)
          })
        )
        exportAllSubjectsAttendanceExcel(allData, defaultTeacher, ay)
        toast.success(`Exported all ${subjects.length} courses to single Excel workbook`)
      } catch (err: unknown) {
        toast.error('Failed to export all subjects: ' + (err instanceof Error ? err.message : String(err)))
      } finally {
        setIsExportingAll(false)
      }
    } else {
      if (!matrix || !selectedSubject) return
      const subject = subjects.find((s) => s.id === selectedSubject)
      if (!subject) return

      const ay = getAcademicYear()
      const teacher = subject.users?.name || user?.name || 'Faculty Instructor'
      const subjectExcel = transformMatrixToExcelSubject(subject, matrix, teacher, ay)

      exportAttendanceExcel(subjectExcel)
      toast.success(`Attendance Excel report downloaded for ${subject.code}`)
    }
  }, [matrix, selectedSubject, subjects, user, toast])

  const printRegister = useCallback(async (mode: 'current' | 'all' = 'current') => {
    if (mode === 'all') {
      if (subjects.length === 0) {
        toast.info('No courses found to print')
        return
      }
      setIsPreparingAllPrint(true)
      try {
        const defaultTeacher = user?.name || 'Faculty Instructor'
        const results: SubjectPrintData[] = await Promise.all(
          subjects.map(async (subj) => {
            const m = await attendanceService.getMatrix(subj)
            const stats: StudentAttendanceStat[] = m.students.map((st) => {
              const applicableSessions = m.sessions.filter(
                (s) => !s.sub_batch_id || s.sub_batch_id === st.sub_batch_id
              )
              const present = applicableSessions.filter((s) => m.records[s.id]?.has(st.usn)).length
              const total = applicableSessions.length
              const percentage = total > 0 ? (present / total) * 100 : 0
              return {
                ...st,
                present,
                total,
                percentage,
                isDefaulter: total > 0 && percentage < 75,
              }
            })
            const sessionTotals = m.sessions.map((sess) => {
              return m.students.filter((st) => m.records[sess.id]?.has(st.usn)).length
            })
            const className = formatSubjectClassNames(subj)
            const semester = getSemesterFromClass(className)
            const sampleUsn = m.students[0]?.usn
            const department = getDepartmentFromClass(className, subj.code, sampleUsn)
            const teacherName = subj.users?.name || defaultTeacher
            const sum = stats.reduce((acc, st) => acc + st.percentage, 0)
            const classAverage = stats.length > 0 && m.sessions.length > 0 ? Math.round((sum / stats.length) * 10) / 10 : null

            return {
              subject: subj,
              matrix: m,
              stats,
              sessionTotals,
              className,
              semester,
              department,
              teacherName,
              totalStudents: stats.length,
              totalSessions: m.sessions.length,
              classAverage,
            }
          })
        )
        setAllSubjectsMatrices(results)
        setIsPrintingAll(true)
        setTimeout(() => {
          window.print()
        }, 350)
      } catch (err: unknown) {
        toast.error('Failed to prepare all subjects for print: ' + (err instanceof Error ? err.message : String(err)))
      } finally {
        setIsPreparingAllPrint(false)
      }
    } else {
      setIsPrintingAll(false)
      window.print()
    }
  }, [subjects, user, toast])

  const currentSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubject),
    [subjects, selectedSubject]
  )

  const sessionTotals = useMemo(() => {
    if (!matrix) return []
    return matrix.sessions.map((sess) => {
      return matrix.students.filter((st) => matrix.records[sess.id]?.has(st.usn)).length
    })
  }, [matrix])

  // Compute student percentages and defaulters (< 75%)
  const studentStats: StudentAttendanceStat[] = useMemo(() => {
    if (!matrix) return []
    return matrix.students.map((st) => {
      const applicableSessions = matrix.sessions.filter(
        (s) => !s.sub_batch_id || s.sub_batch_id === st.sub_batch_id
      )
      const present = applicableSessions.filter((s) => matrix.records[s.id]?.has(st.usn)).length
      const total = applicableSessions.length
      const percentage = total > 0 ? (present / total) * 100 : 0
      const isDefaulter = total > 0 && percentage < 75
      return {
        ...st,
        present,
        total,
        percentage,
        isDefaulter,
      }
    })
  }, [matrix])

  const defaultersCount = useMemo(() => {
    if (!matrix?.sessions.length) return 0
    return studentStats.filter((s) => s.isDefaulter).length
  }, [studentStats, matrix])

  const classAverage = useMemo(() => {
    if (!studentStats.length || !matrix?.sessions.length) return null
    const sum = studentStats.reduce((acc, st) => acc + st.percentage, 0)
    return Math.round((sum / studentStats.length) * 10) / 10
  }, [studentStats, matrix])

  const availableBatches = useMemo(() => {
    if (!matrix) return []
    const batchMap = new Map<string, string>()
    matrix.students.forEach((st) => {
      if (st.sub_batch_id && st.sub_batches?.name) {
        batchMap.set(st.sub_batch_id, st.sub_batches.name)
      }
    })
    return Array.from(batchMap.entries()).map(([id, name]) => ({ id, name }))
  }, [matrix])

  const displayedStudents = useMemo(() => {
    let list = studentStats

    if (showDefaultersOnly) {
      list = list.filter((s) => s.isDefaulter)
    }

    if (selectedBatchFilter !== 'ALL') {
      if (selectedBatchFilter === 'NO_BATCH') {
        list = list.filter((s) => !s.sub_batch_id)
      } else {
        list = list.filter((s) => s.sub_batch_id === selectedBatchFilter)
      }
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim()
      list = list.filter((s) =>
        s.name.toLowerCase().includes(q) ||
        s.usn.toLowerCase().includes(q)
      )
    }

    return list
  }, [studentStats, showDefaultersOnly, selectedBatchFilter, searchQuery])

  return {
    user,
    loading,
    matrixLoading,
    subjects,
    selectedSubject,
    setSelectedSubject,
    currentSubject,
    matrix,
    editMode,
    setEditMode,
    showDefaultersOnly,
    setShowDefaultersOnly,
    defaultersCount,
    classAverage,
    searchQuery,
    setSearchQuery,
    selectedBatchFilter,
    setSelectedBatchFilter,
    availableBatches,
    displayedStudents,
    studentStats,
    toggling,
    toggleAttendance,
    deleteSession,
    exportExcel,
    printRegister,
    sessionTotals,
    recordSession,
    refreshMatrix,
    // Multi-subject & Print states
    isExportingAll,
    isPreparingAllPrint,
    isPrintingAll,
    setIsPrintingAll,
    allSubjectsMatrices,
    formatSubjectClass: formatSubjectClassNames,
    getSemester: getSemesterFromClass,
    getDepartment: getDepartmentFromClass,
    academicYear: getAcademicYear(),
  }
}
