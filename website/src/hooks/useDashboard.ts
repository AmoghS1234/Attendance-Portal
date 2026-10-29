import { useEffect, useState, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { dashboardService } from '../services/dashboard'
import type { DashboardStats } from '../services/dashboard'
import { useAuth } from '../contexts/AuthContext'

export function useDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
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
  const [subjects, setSubjects] = useState<{ id: string; name: string; classes?: { name?: string } | null }[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  const loadData = useCallback(async () => {
    if (!user) return
    try {
      if (user.role === 'admin') {
        const adminStats = await dashboardService.getAdminStats()
        setStats(adminStats)
      } else if (user.role === 'teacher') {
        const { data: subData } = await dashboardService.getTeacherSubjects(user.id)
        if (subData) {
          setSubjects(subData as unknown as { id: string; name: string; classes?: { name?: string } | null }[])
          if (subData.length > 0) setSelectedSubjectId(subData[0].id)
        }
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

    const { error } = await dashboardService.startSession(selectedSubjectId)

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
    } else {
      setIsModalOpen(false)
      navigate('/attendance-book')
    }
  }, [selectedSubjectId, navigate])

  return {
    user,
    loading,
    stats,
    isModalOpen,
    setIsModalOpen,
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    modalLoading,
    modalError,
    startSession,
    navigate,
    refresh: loadData
  }
}
