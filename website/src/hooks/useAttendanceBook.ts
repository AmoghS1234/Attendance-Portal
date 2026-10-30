import { useEffect, useState, useCallback, useMemo } from 'react'
import { attendanceService } from '../services/attendance'
import type { SubjectOption, AttendanceMatrix } from '../services/attendance'
import { exportAttendanceExcel } from '../lib/excel'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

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

  const loadSubjects = useCallback(async () => {
    try {
      const { data } = await attendanceService.getSubjects()
      if (data && data.length > 0) {
        setSubjects(data as unknown as SubjectOption[])
        setSelectedSubject((prev) => prev || data[0].id)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSubjects()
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
      } finally {
        if (isMounted) setMatrixLoading(false)
      }
    })

    return () => {
      isMounted = false
    }
  }, [selectedSubject, subjects])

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
    } finally {
      setMatrixLoading(false)
    }
  }, [selectedSubject, subjects])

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

  const recordSession = useCallback(async (subBatchId?: string | null, dateStr?: string) => {
    if (!selectedSubject) return
    const { error } = await attendanceService.createRecordedSession(
      selectedSubject,
      subBatchId || null,
      dateStr
    )
    if (error) {
      toast.error('Failed to record session: ' + error.message)
    } else {
      toast.success('Session recorded in register. You can now mark attendance.')
      auditService.logAction('SESSION_RECORDED', 'session', null, {
        subject_id: selectedSubject,
        sub_batch_id: subBatchId || null,
      })
      refreshMatrix()
    }
  }, [selectedSubject, refreshMatrix, toast])

  const exportExcel = useCallback(() => {
    if (!matrix || !selectedSubject) return
    const subject = subjects.find((s) => s.id === selectedSubject)
    if (!subject) return

    // Disambiguate duplicate dates if multiple sessions happened on the same date
    const dateCounts: Record<string, number> = {}
    matrix.sessions.forEach((s) => {
      dateCounts[s.date] = (dateCounts[s.date] || 0) + 1
    })

    const dateSeen: Record<string, number> = {}
    const sessionCols = matrix.sessions.map((sess) => {
      let label = sess.date
      if (dateCounts[sess.date] > 1) {
        dateSeen[sess.date] = (dateSeen[sess.date] || 0) + 1
        label = `${sess.date} (S${dateSeen[sess.date]})`
      }
      return { id: sess.id, label }
    })

    const rows = matrix.students.map((student) => {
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

    // Resolve class label including any multi-classes
    let classLabel = subject.classes?.name || 'Class'
    if (subject.subject_classes && subject.subject_classes.length > 0) {
      const extraNames = subject.subject_classes.map(sc => sc.classes?.name).filter(Boolean)
      if (extraNames.length > 0) {
        classLabel = `${classLabel} + ${extraNames.join(' + ')}`
      }
    }

    exportAttendanceExcel(
      rows,
      sessionCols,
      subject.name,
      subject.code,
      classLabel
    )
    toast.success('Attendance Excel report downloaded')
  }, [matrix, selectedSubject, subjects, toast])

  const printRegister = useCallback(() => {
    window.print()
  }, [])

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
  // ACCURATE ACADEMIC CALCULATION: Only counts sessions the student was actually assigned to!
  const studentStats = useMemo(() => {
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

  const excellentCount = useMemo(() => {
    if (!matrix?.sessions.length) return 0
    return studentStats.filter((s) => s.percentage >= 85).length
  }, [studentStats, matrix])

  const goodCount = useMemo(() => {
    if (!matrix?.sessions.length) return 0
    return studentStats.filter((s) => s.percentage >= 75 && s.percentage < 85).length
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
    excellentCount,
    goodCount,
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
  }
}
