import { supabase } from '../lib/supabase'

export interface SubjectStats {
  subject_id: string
  subject_name: string
  subject_code: string
  total_sessions: number
  sessions_present: number
  percentage: number
}

export interface RecentActivity {
  session_id: string
  subject_name: string
  subject_code: string
  session_date: string
  was_present: boolean
}

export interface SubjectDetail {
  session_id: string
  session_date: string
  was_present: boolean
}

export const studentPortalService = {
  async getStudentData(studentUsn: string) {
    const [statsRes, activityRes] = await Promise.all([
      supabase.rpc('get_student_attendance', { student_usn: studentUsn }),
      supabase.rpc('get_student_recent_activity', { student_usn: studentUsn, max_results: 10 })
    ])

    if (statsRes.error) throw new Error(statsRes.error.message)
    if (activityRes.error) throw new Error(activityRes.error.message)

    const stats: SubjectStats[] = (statsRes.data || []).map((s: {
      subject_id: string
      subject_name: string
      subject_code: string
      total_sessions: number
      sessions_present: number
    }) => ({
      ...s,
      percentage: s.total_sessions > 0 ? (s.sessions_present / s.total_sessions) * 100 : 0
    }))

    const activity: RecentActivity[] = activityRes.data || []

    return { stats, activity }
  },

  async getSubjectDetails(studentUsn: string, subjectUuid: string): Promise<SubjectDetail[]> {
    const { data, error } = await supabase.rpc('get_student_subject_details', {
      student_usn: studentUsn,
      subject_uuid: subjectUuid
    })
    if (error) throw new Error(error.message)
    return data || []
  }
}

