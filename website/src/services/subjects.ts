import { supabase } from '../lib/supabase'

export interface SubjectItem {
  id: string
  name: string
  code: string
  class_id: string
  teacher_id: string
  created_at?: string
  users?: { name: string } | null
  classes?: { name: string } | null
  subject_classes?: { class_id: string; classes?: { name: string } | null }[]
  subject_teachers?: { teacher_id: string; users?: { name: string } | null }[]
}

export interface SubjectInput {
  name: string
  code: string
  class_id: string
  additional_class_ids?: string[]
  teacher_id: string
  co_teacher_ids?: string[]
}

export const subjectsService = {
  async getAll() {
    return supabase
      .from('subjects')
      .select('*, users(name), classes(name), subject_classes(class_id, classes(name)), subject_teachers(teacher_id, users(name))')
      .order('created_at', { ascending: false })
  },

  async getTeachers() {
    return supabase.from('users').select('id, name').eq('role', 'teacher')
  },

  async getClasses() {
    return supabase.from('classes').select('id, name')
  },

  async create(input: SubjectInput) {
    const res = await supabase.from('subjects').insert({
      name: input.name.trim(),
      code: input.code.toUpperCase().trim(),
      class_id: input.class_id,
      teacher_id: input.teacher_id,
    }).select('id').single()

    if (res.error) return res

    // Link additional sections for combined multi-class lectures
    if (input.additional_class_ids && input.additional_class_ids.length > 0) {
      const links = input.additional_class_ids.map((cid) => ({
        subject_id: res.data.id,
        class_id: cid,
      }))
      await supabase.from('subject_classes').insert(links)
    }

    // Link co-teachers
    if (input.co_teacher_ids && input.co_teacher_ids.length > 0) {
      const teachers = input.co_teacher_ids.map((tid) => ({
        subject_id: res.data.id,
        teacher_id: tid,
        role: 'co_teacher',
      }))
      await supabase.from('subject_teachers').insert(teachers)
    }

    return res
  },

  async delete(id: string) {
    return supabase.from('subjects').delete().eq('id', id)
  }
}
