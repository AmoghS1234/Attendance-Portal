import { useEffect, useState, useCallback } from 'react'
import { studentPortalService } from '../services/studentPortal'
import type { SubjectStats, RecentActivity, SubjectDetail } from '../services/studentPortal'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

export function useStudentDashboard() {
  const { user } = useAuth()
  const userId = user?.id
  const toast = useToast()
  const [stats, setStats] = useState<SubjectStats[]>([])
  const [activity, setActivity] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedSubject, setSelectedSubject] = useState<SubjectStats | null>(null)
  const [subjectDetails, setSubjectDetails] = useState<SubjectDetail[]>([])
  const [detailsLoading, setDetailsLoading] = useState(false)

  const loadData = useCallback(async () => {
    if (!userId) return
    try {
      const { stats: s, activity: a } = await studentPortalService.getStudentData(userId)
      setStats(s)
      setActivity(a)
    } catch (err: unknown) {
      toast.error('Failed to load attendance data: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setLoading(false)
    }
  }, [userId, toast])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadData()
    })
  }, [loadData])

  const handleSubjectClick = useCallback(async (subject: SubjectStats) => {
    if (!userId) return
    setSelectedSubject(subject)
    setDetailsLoading(true)
    try {
      const details = await studentPortalService.getSubjectDetails(userId, subject.subject_id)
      setSubjectDetails(details)
    } catch (err: unknown) {
      toast.error('Failed to load session details: ' + (err instanceof Error ? err.message : String(err)))
    } finally {
      setDetailsLoading(false)
    }
  }, [userId, toast])

  return {
    user,
    stats,
    activity,
    loading,
    selectedSubject,
    setSelectedSubject,
    subjectDetails,
    detailsLoading,
    handleSubjectClick,
    refresh: loadData
  }
}
