import { supabase } from '../lib/supabase'

export interface ClassItem {
  id: string
  name: string
  created_at?: string
}

export interface SubBatchItem {
  id: string
  class_id: string
  name: string
  created_at?: string
}

export const classesService = {
  async getAll() {
    return supabase.from('classes').select('*').order('created_at', { ascending: false })
  },

  async getStudentCounts() {
    return supabase.from('students').select('class_id')
  },

  async create(name: string) {
    return supabase.from('classes').insert({ name: name.trim() })
  },

  async update(id: string, name: string) {
    return supabase.from('classes').update({ name: name.trim() }).eq('id', id)
  },

  async delete(id: string) {
    // Unassign students from class before deleting
    await supabase.from('students').update({ class_id: null }).eq('class_id', id)
    return supabase.from('classes').delete().eq('id', id)
  },

  async getSubBatches(classId?: string) {
    let query = supabase.from('sub_batches').select('*').order('name')
    if (classId) {
      query = query.eq('class_id', classId)
    }
    return query
  },

  async createSubBatch(classId: string, name: string) {
    return supabase.from('sub_batches').insert({ class_id: classId, name: name.trim() })
  },

  async updateSubBatch(subBatchId: string, name: string) {
    return supabase.from('sub_batches').update({ name: name.trim() }).eq('id', subBatchId)
  },

  async deleteSubBatch(subBatchId: string) {
    return supabase.from('sub_batches').delete().eq('id', subBatchId)
  }
}
