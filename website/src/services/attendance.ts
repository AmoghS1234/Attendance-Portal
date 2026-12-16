import { supabase } from '../lib/supabase'

export interface SubjectOption {
  id: string
  name: string
  code: string
  class_id: string
  teacher_id?: string
  users?: { name: string } | null
  classes?: { name: string } | null
  subject_classes?: { class_id: string; classes?: { name: string } | null }[]
  subject_teachers?: { teacher_id: string; users?: { name: string } | null }[]
}

export interface AttendanceStudent {
  usn: string
  name: string
  class_id?: string | null
  sub_batch_id?: string | null
  sub_batches?: { name: string } | null
}

export interface AttendanceSession {
  id: string
  date: string
  fullDate: string
  sub_batch_id?: string | null
  sub_batch_name?: string | null
}

export interface AttendanceMatrix {
  students: AttendanceStudent[]
  sessions: AttendanceSession[]
  records: Record<string, Set<string>> // session_id -> Set<usn>
}

const PAGE_SIZE = 1000

async function fetchAllPages<T>(
  fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>
): Promise<T[]> {
  const allRows: T[] = []
  let from = 0
  while (true) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(error.message)
    const rows = data || []
    allRows.push(...rows)
    if (rows.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }
  return allRows
}

export const attendanceService = {
  async getSubjects() {
    return supabase
      .from('subjects')
      .select('id, name, code, class_id, teacher_id, users!teacher_id(name), classes!class_id(name), subject_classes(class_id, classes!class_id(name)), subject_teachers(teacher_id, users!teacher_id(name))')
      .order('name')
  },

  async getMatrix(subject: SubjectOption): Promise<AttendanceMatrix> {
    // 1. Resolve all linked classes (support for multi-class combined sessions)
    const { data: multiClasses, error: mcError } = await supabase
      .from('subject_classes')
      .select('class_id')
      .eq('subject_id', subject.id)

    if (mcError) throw new Error(mcError.message)

    const classIds = [subject.class_id]
    if (multiClasses && multiClasses.length > 0) {
      multiClasses.forEach((mc) => {
        if (!classIds.includes(mc.class_id)) classIds.push(mc.class_id)
      })
    }

    const [studentsData, sessionsData, subBatchesRes] = await Promise.all([
      fetchAllPages((from, to) =>
        supabase
          .from('students')
          .select('usn, name, class_id, sub_batch_id, sub_batches(name)')
          .in('class_id', classIds)
          .order('usn', { ascending: true })
          .range(from, to)
      ),
      fetchAllPages<{ id: string; started_at: string; sub_batch_id: string | null }>((from, to) =>
        supabase
          .from('sessions')
          .select('id, started_at, sub_batch_id')
          .eq('subject_id', subject.id)
          .eq('is_active', false)
          .order('started_at', { ascending: true })
          .order('id', { ascending: true })
          .range(from, to)
      ),
      supabase
        .from('sub_batches')
        .select('id, name')
        .in('class_id', classIds)
    ])

    if (subBatchesRes.error) throw new Error(subBatchesRes.error.message)

    const batchMap: Record<string, string> = {}
    if (subBatchesRes.data) {
      subBatchesRes.data.forEach((b) => {
        batchMap[b.id] = b.name
      })
    }

    const sessionIds = sessionsData.map((s) => s.id)

    let attendanceData: { session_id: string; usn: string }[] = []
    if (sessionIds.length > 0) {
      attendanceData = await fetchAllPages<{ session_id: string; usn: string }>((from, to) =>
        supabase
          .from('attendance')
          .select('session_id, usn')
          .in('session_id', sessionIds)
          .order('id', { ascending: true })
          .range(from, to)
      )
    }

    const records: Record<string, Set<string>> = {}
    attendanceData.forEach((a) => {
      if (!records[a.session_id]) records[a.session_id] = new Set()
      records[a.session_id].add(a.usn)
    })

    return {
      students: studentsData as unknown as AttendanceStudent[],
      sessions: sessionsData.map((s) => ({
        id: s.id,
        sub_batch_id: s.sub_batch_id,
        sub_batch_name: s.sub_batch_id ? batchMap[s.sub_batch_id] || 'Batch' : null,
        date: new Date(s.started_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        fullDate: new Date(s.started_at).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      })),
      records,
    }
  },

  async addAttendance(sessionId: string, usn: string) {
    return supabase.from('attendance').insert({ session_id: sessionId, usn }).select()
  },

  async removeAttendance(sessionId: string, usn: string) {
    return supabase.from('attendance').delete().eq('session_id', sessionId).eq('usn', usn).select()
  },

  async deleteSession(sessionId: string) {
    // Clean up attendance children prior to deleting session
    await supabase.from('attendance').delete().eq('session_id', sessionId)
    return supabase.from('sessions').delete().eq('id', sessionId)
  },

  async createRecordedSession(subjectId: string, subBatchId?: string | null, dateStr?: string) {
    const startedAt = dateStr ? new Date(dateStr).toISOString() : new Date().toISOString()
    return supabase.from('sessions').insert({
      subject_id: subjectId,
      sub_batch_id: subBatchId || null,
      is_active: false,
      started_at: startedAt,
      ended_at: startedAt
    }).select().single()
  }
}
