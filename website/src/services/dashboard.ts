import { supabase } from '../lib/supabase'

export interface DashboardStats {
  teachers: number
  classes: number
  subjects: number
  students: number
  devices: number
  sessions: number
}

export interface ActiveSessionItem {
  id: string
  started_at: string
  sub_batch_id?: string | null
  subjects?: {
    name: string
    code: string
    classes?: { name: string } | null
  } | null
  sub_batches?: {
    name: string
  } | null
  attendance?: { count: number }[]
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

  async getActiveSessions() {
    return supabase
      .from('sessions')
      .select('id, started_at, sub_batch_id, subjects(name, code, classes(name)), sub_batches(name), attendance(count)')
      .eq('is_active', true)
      .order('started_at', { ascending: false })
  },

  async getTeacherSubjects(teacherId: string) {
    return supabase.from('subjects').select('id, name, class_id, classes(name)').eq('teacher_id', teacherId)
  },

  async getSubBatches() {
    return supabase.from('sub_batches').select('id, name, class_id')
  },

  async startSession(subjectId: string, subBatchId?: string | null) {
    const payload: { subject_id: string; is_active: boolean; sub_batch_id?: string | null } = {
      subject_id: subjectId,
      is_active: true
    }
    if (subBatchId) payload.sub_batch_id = subBatchId
    return supabase.from('sessions').insert(payload)
  }
}

