import { supabase } from '../lib/supabase'

export interface SessionItem {
  id: string
  subject_id: string
  sub_batch_id?: string | null
  started_at: string
  ended_at: string | null
  is_active: boolean
  subjects?: {
    name: string
    classes?: { name: string } | null
    subject_classes?: { class_id: string; classes?: { name: string } | null }[]
  } | null
  sub_batches?: {
    name: string
  } | null
  attendance: { count: number }[]
}

export interface SubjectOptionItem {
  id: string
  name: string
  class_id: string
  classes?: { name: string } | null
  subject_classes?: { class_id: string; classes?: { name: string } | null }[]
}

export interface AttendanceRecord {
  id: string
  session_id: string
  usn: string
  submitted_at: string
  mac_address?: string | null
  ip_address?: string | null
  students?: { name: string } | null
}

export const sessionsService = {
  async getSessions(userRole?: string, userId?: string) {
    let query = supabase
      .from('sessions')
      .select('*, subjects(name, classes!class_id(name), subject_classes(class_id, classes!class_id(name))), sub_batches(name), attendance(count)')
      .order('started_at', { ascending: false })

    if (userRole === 'teacher' && userId) {
      query = query.eq('subjects.teacher_id', userId)
    }

    return query
  },

  async getSubjects(userRole?: string, userId?: string) {
    let query = supabase.from('subjects').select('id, name, class_id, classes!class_id(name), subject_classes(class_id, classes!class_id(name))')
    if (userRole === 'teacher' && userId) {
      query = query.eq('teacher_id', userId)
    }
    return query
  },

  async getSubBatches() {
    return supabase.from('sub_batches').select('id, name, class_id')
  },

  async getRoster(sessionId: string) {
    return supabase
      .from('attendance')
      .select('*, students(name)')
      .eq('session_id', sessionId)
      .order('submitted_at', { ascending: false })
  },

  async startSession(subjectId: string, subBatchId?: string | null) {
    const payload: { subject_id: string; sub_batch_id?: string | null } = { subject_id: subjectId }
    if (subBatchId) payload.sub_batch_id = subBatchId
    return supabase.from('sessions').insert(payload)
  },

  async endSession(sessionId: string) {
    return supabase
      .from('sessions')
      .update({ is_active: false, ended_at: new Date().toISOString() })
      .eq('id', sessionId)
  }
}
