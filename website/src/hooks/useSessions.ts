import { useEffect, useState, useCallback, useMemo } from 'react'
import { sessionsService } from '../services/sessions'
import type { SessionItem, AttendanceRecord, SubjectOptionItem } from '../services/sessions'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

export function useSessions() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<SessionItem[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  // Roster view state
  const [selectedSession, setSelectedSession] = useState<SessionItem | null>(null)
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([])
  const [loadingAttendance, setLoadingAttendance] = useState(false)
  
  // New session modal state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [subjects, setSubjects] = useState<SubjectOptionItem[]>([])
  const [subBatches, setSubBatches] = useState<{ id: string; name: string; class_id: string }[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [selectedSubBatchId, setSelectedSubBatchId] = useState('')
  const [isLiveSession, setIsLiveSession] = useState(false)
  const [sessionDate, setSessionDate] = useState('')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!user) return
    try {
      const [sessRes, subRes, batchRes] = await Promise.all([
        sessionsService.getSessions(),
        sessionsService.getSubjects(),
        sessionsService.getSubBatches()
      ])

      if (sessRes.error) {
        toast.error('Failed to load sessions: ' + sessRes.error.message)
      } else if (sessRes.data) {
        const validSessions = user.role === 'teacher' 
          ? (sessRes.data as unknown as SessionItem[]).filter(d => d.subjects) 
          : (sessRes.data as unknown as SessionItem[])
        setSessions(validSessions)
      }

      if (subRes.error) {
        toast.error('Failed to load subjects: ' + subRes.error.message)
      } else if (subRes.data) {
        setSubjects(subRes.data as unknown as SubjectOptionItem[])
        if (subRes.data.length > 0) {
          setSelectedSubjectId(subRes.data[0].id)
        }
      }

      if (batchRes.error) {
        toast.error('Failed to load sub-batches: ' + batchRes.error.message)
      } else if (batchRes.data) {
        setSubBatches(batchRes.data)
      }
    } catch (err: unknown) {
      toast.error('Failed to load sessions: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setLoading(false)
    }
  }, [user, toast])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadData()
    })
  }, [loadData])

  const viewRoster = useCallback(async (session: SessionItem) => {
    setSelectedSession(session)
    setLoadingAttendance(true)
    try {
      const { data } = await sessionsService.getRoster(session.id)
      if (data) setAttendance(data as AttendanceRecord[])
    } finally {
      setLoadingAttendance(false)
    }
  }, [])

  const startSession = useCallback(async () => {
    if (!selectedSubjectId) return
    setModalLoading(true)
    setModalError(null)

    const { error } = await sessionsService.createSession(
      selectedSubjectId, 
      selectedSubBatchId || null,
      isLiveSession,
      sessionDate || undefined
    )

    if (error) {
      setModalError(error.message)
    } else {
      setIsModalOpen(false)
      setSelectedSubBatchId('')
      setIsLiveSession(false)
      setSessionDate('')
      toast.success(isLiveSession ? 'Live attendance session started' : 'Attendance session recorded successfully')
      auditService.logAction(isLiveSession ? 'SESSION_STARTED' : 'SESSION_RECORDED', 'session', null, {
        subject_id: selectedSubjectId,
        sub_batch_id: selectedSubBatchId || null,
        is_live: isLiveSession,
      })
      loadData()
    }
    setModalLoading(false)
  }, [selectedSubjectId, selectedSubBatchId, isLiveSession, sessionDate, loadData, toast])

  const endSession = useCallback(async (sessionId: string) => {
    const confirmed = await confirm({
      title: 'End Attendance Session',
      message: 'Are you sure you want to end this attendance session? Students will no longer be able to submit attendance.',
      confirmText: 'End Session',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await sessionsService.endSession(sessionId)
    if (error) {
      toast.error('Failed to end session: ' + error.message)
    } else {
      toast.success('Attendance session closed')
      auditService.logAction('SESSION_ENDED', 'session', sessionId)
      loadData()
    }
  }, [confirm, loadData, toast])

  const filteredSessions = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return sessions
    return sessions.filter(
      (s) =>
        s.subjects?.name?.toLowerCase().includes(q) ||
        s.subjects?.classes?.name?.toLowerCase().includes(q) ||
        s.sub_batches?.name?.toLowerCase().includes(q)
    )
  }, [sessions, searchQuery])

  return {
    user,
    loading,
    sessions: filteredSessions,
    searchQuery,
    setSearchQuery,
    selectedSession,
    setSelectedSession,
    attendance,
    loadingAttendance,
    viewRoster,
    isModalOpen,
    setIsModalOpen,
    subjects,
    subBatches,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubBatchId,
    setSelectedSubBatchId,
    isLiveSession,
    setIsLiveSession,
    sessionDate,
    setSessionDate,
    modalLoading,
    modalError,
    setModalError,
    startSession,
    endSession,
    refreshSessions: loadData
  }
}
