import { supabase } from '../lib/supabase'

export interface Student {
  usn: string
  name: string
  class_id: string | null
  sub_batch_id?: string | null
  created_at?: string
  classes?: { name: string } | null
  sub_batches?: { name: string } | null
}

export interface StudentInput {
  usn: string
  name: string
  class_id?: string | null
  sub_batch_id?: string | null
}

export const studentsService = {
  async getAll() {
    return supabase
      .from('students')
      .select('*, classes(name), sub_batches(name)')
      .order('usn', { ascending: true })
  },

  async create(student: StudentInput) {
    return supabase.from('students').insert({
      usn: student.usn.toUpperCase().trim(),
      name: student.name.trim(),
      class_id: student.class_id || null,
      sub_batch_id: student.sub_batch_id || null,
    })
  },

  async createBatch(students: StudentInput[]) {
    const payload = students.map((s) => ({
      usn: s.usn.toUpperCase().trim(),
      name: s.name.trim(),
      class_id: s.class_id || null,
      sub_batch_id: s.sub_batch_id || null,
    }))
    return supabase.from('students').upsert(payload, { onConflict: 'usn' }).select()
  },

  async update(usn: string, data: Partial<StudentInput>) {
    const payload: Record<string, unknown> = {}
    if (data.name !== undefined) payload.name = data.name.trim()
    if (data.class_id !== undefined) payload.class_id = data.class_id || null
    if (data.sub_batch_id !== undefined) payload.sub_batch_id = data.sub_batch_id || null
    return supabase.from('students').update(payload).eq('usn', usn)
  },

  async updateBatch(usns: string[], updates: { class_id?: string | null; sub_batch_id?: string | null }) {
    const payload: Record<string, unknown> = {}
    if (updates.class_id !== undefined) payload.class_id = updates.class_id || null
    if (updates.sub_batch_id !== undefined) payload.sub_batch_id = updates.sub_batch_id || null
    return supabase.from('students').update(payload).in('usn', usns)
  },

  async delete(usn: string) {
    await supabase.from('attendance').delete().eq('usn', usn)
    await supabase.from('device_registry').delete().eq('usn', usn)
    return supabase.from('students').delete().eq('usn', usn)
  },

  async deleteBatch(usns: string[]) {
    if (usns.length === 0) return { error: null }
    await supabase.from('attendance').delete().in('usn', usns)
    await supabase.from('device_registry').delete().in('usn', usns)
    return supabase.from('students').delete().in('usn', usns)
  },

  async unlinkDevice(usn: string) {
    return supabase.from('device_registry').delete().eq('usn', usn)
  },

  async getDevices() {
    return supabase.from('device_registry').select('usn, mac_address')
  },

  async getClasses() {
    return supabase.from('classes').select('id, name')
  },

  async getSubBatches() {
    return supabase.from('sub_batches').select('id, name, class_id, classes(name)')
  }
}
