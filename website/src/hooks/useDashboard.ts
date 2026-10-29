import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { dashboardService } from '../services/dashboard'
import type { DashboardStats, ActiveSessionItem } from '../services/dashboard'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { auditService } from '../services/audit'

export function useDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const [loading, setLoading] = useState(true)
  const [activeSessions, setActiveSessions] = useState<ActiveSessionItem[]>([])
  const [stats, setStats] = useState<DashboardStats>({
    teachers: 0,
    classes: 0,
    subjects: 0,
    students: 0,
    devices: 0,
    sessions: 0
  })

  // Manual Session State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [subjects, setSubjects] = useState<{ id: string; name: string; class_id?: string; classes?: { name?: string } | null }[]>([])
  const [subBatches, setSubBatches] = useState<{ id: string; name: string; class_id: string }[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [selectedSubBatchId, setSelectedSubBatchId] = useState('')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!user) return
    try {
      const activePromise = dashboardService.getActiveSessions()
      if (user.role === 'admin') {
        const [adminStats, activeRes] = await Promise.all([
          dashboardService.getAdminStats(),
          activePromise
        ])
        setStats(adminStats)
        if (activeRes.data) setActiveSessions(activeRes.data as unknown as ActiveSessionItem[])
      } else if (user.role === 'teacher') {
        const [subRes, batchRes, activeRes] = await Promise.all([
          dashboardService.getTeacherSubjects(),
          dashboardService.getSubBatches(),
          activePromise
        ])
        if (subRes.data) {
          setSubjects(subRes.data as unknown as { id: string; name: string; class_id?: string; classes?: { name?: string } | null }[])
          if (subRes.data.length > 0) setSelectedSubjectId(subRes.data[0].id)
        }
        if (batchRes.data) setSubBatches(batchRes.data)
        if (activeRes.data) setActiveSessions(activeRes.data as unknown as ActiveSessionItem[])
      }
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadData()
  }, [loadData])

  const startSession = useCallback(async () => {
    if (!selectedSubjectId) return
    setModalLoading(true)
    setModalError(null)

    const { error } = await dashboardService.startSession(selectedSubjectId, selectedSubBatchId || null)

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
    } else {
      setIsModalOpen(false)
      setSelectedSubBatchId('')
      toast.success('Live attendance session started')
      auditService.logAction('SESSION_STARTED', 'session', null, {
        subject_id: selectedSubjectId,
        sub_batch_id: selectedSubBatchId || null,
      })
      navigate('/attendance-book')
    }
  }, [selectedSubjectId, selectedSubBatchId, navigate, toast])

  return {
    user,
    loading,
    stats,
    activeSessions,
    isModalOpen,
    setIsModalOpen,
    subjects,
    subBatches,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubBatchId,
    setSelectedSubBatchId,
    modalLoading,
    modalError,
    startSession,
    navigate,
    refresh: loadData
  }
}
