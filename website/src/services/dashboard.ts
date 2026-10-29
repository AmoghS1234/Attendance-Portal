import { supabase } from '../lib/supabase'

export interface DashboardStats {
  teachers: number
  classes: number
  subjects: number
  students: number
  devices: number
  sessions: number
}

export const dashboardService = {
  async getAdminStats(): Promise<DashboardStats> {
    const [t, c, sub, s, d, sess] = await Promise.all([
      supabase.from('users').select('id', { count: 'exact', head: true }).eq('role', 'teacher'),
      supabase.from('classes').select('id', { count: 'exact', head: true }),
      supabase.from('subjects').select('id', { count: 'exact', head: true }),
      supabase.from('students').select('usn', { count: 'exact', head: true }),
      supabase.from('device_registry').select('usn', { count: 'exact', head: true }),
      supabase.from('sessions').select('id', { count: 'exact', head: true })
    ])

    return {
      teachers: t.count || 0,
      classes: c.count || 0,
      subjects: sub.count || 0,
      students: s.count || 0,
      devices: d.count || 0,
      sessions: sess.count || 0
    }
  },

  async getTeacherSubjects(teacherId: string) {
    return supabase.from('subjects').select('id, name, classes(name)').eq('teacher_id', teacherId)
  },

  async startSession(subjectId: string) {
    return supabase.from('sessions').insert({
      subject_id: subjectId,
      is_active: true
    })
  }
}

