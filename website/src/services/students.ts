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

  async delete(usn: string) {
    await supabase.from('device_registry').delete().eq('usn', usn)
    return supabase.from('students').delete().eq('usn', usn)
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
    return supabase.from('sub_batches').select('id, name, class_id')
  }
}
