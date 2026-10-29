import { useEffect, useState, useCallback } from 'react'
import { studentPortalService } from '../services/studentPortal'
import type { SubjectStats, RecentActivity, SubjectDetail } from '../services/studentPortal'
import { useAuth } from '../contexts/AuthContext'

export function useStudentDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<SubjectStats[]>([])
  const [activity, setActivity] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedSubject, setSelectedSubject] = useState<SubjectStats | null>(null)
  const [subjectDetails, setSubjectDetails] = useState<SubjectDetail[]>([])
  const [detailsLoading, setDetailsLoading] = useState(false)

  const loadData = useCallback(async () => {
    if (!user?.id) return
    try {
      const { stats: s, activity: a } = await studentPortalService.getStudentData(user.id)
      setStats(s)
      setActivity(a)
    } finally {
      setLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSubjectClick = useCallback(async (subject: SubjectStats) => {
    if (!user?.id) return
    setSelectedSubject(subject)
    setDetailsLoading(true)
    try {
      const details = await studentPortalService.getSubjectDetails(user.id, subject.subject_id)
      setSubjectDetails(details)
    } finally {
      setDetailsLoading(false)
    }
  }, [user?.id])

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

