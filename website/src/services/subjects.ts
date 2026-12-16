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
  class_id?: string
  class_ids?: string[]
  additional_class_ids?: string[]
  teacher_id: string
  co_teacher_ids?: string[]
}

export const subjectsService = {
  async getAll() {
    return supabase
      .from('subjects')
      .select('*, users!teacher_id(name), classes!class_id(name), subject_classes(class_id, classes!class_id(name)), subject_teachers(teacher_id, users!teacher_id(name))')
      .order('created_at', { ascending: false })
  },

  async getTeachers() {
    return supabase.from('users').select('id, name').eq('role', 'teacher')
  },

  async getClasses() {
    return supabase.from('classes').select('id, name')
  },

  async create(input: SubjectInput) {
    const allClassIds = Array.from(new Set(
      input.class_ids && input.class_ids.length > 0
        ? input.class_ids
        : [input.class_id, ...(input.additional_class_ids || [])].filter(Boolean) as string[]
    ))
    const primaryClassId = allClassIds[0] || input.class_id || ''

    const res = await supabase.from('subjects').insert({
      name: input.name.trim(),
      code: input.code.toUpperCase().trim(),
      class_id: primaryClassId,
      teacher_id: input.teacher_id,
    }).select('id').single()

    if (res.error) return res

    // Link ALL enrolled classes into subject_classes so join table reflects complete roster
    if (allClassIds.length > 0) {
      const links = allClassIds.map((cid) => ({
        subject_id: res.data.id,
        class_id: cid,
      }))
      const { error: scError } = await supabase.from('subject_classes').insert(links)
      if (scError) return { data: null, error: scError }
    }

    // Link co-teachers
    if (input.co_teacher_ids && input.co_teacher_ids.length > 0) {
      const teachers = input.co_teacher_ids.map((tid) => ({
        subject_id: res.data.id,
        teacher_id: tid,
        role: 'co_teacher',
      }))
      const { error: stError } = await supabase.from('subject_teachers').insert(teachers)
      if (stError) return { data: null, error: stError }
    }

    return res
  },

  async update(id: string, input: SubjectInput) {
    const allClassIds = Array.from(new Set(
      input.class_ids && input.class_ids.length > 0
        ? input.class_ids
        : [input.class_id, ...(input.additional_class_ids || [])].filter(Boolean) as string[]
    ))
    const primaryClassId = allClassIds[0] || input.class_id || ''

    const res = await supabase.from('subjects').update({
      name: input.name.trim(),
      code: input.code.toUpperCase().trim(),
      class_id: primaryClassId,
      teacher_id: input.teacher_id,
    }).eq('id', id)

    if (res.error) return res

    // Re-sync subject_classes
    const { error: delScErr } = await supabase.from('subject_classes').delete().eq('subject_id', id)
    if (delScErr) return { data: null, error: delScErr }
    if (allClassIds.length > 0) {
      const links = allClassIds.map((cid) => ({
        subject_id: id,
        class_id: cid,
      }))
      const { error: insScErr } = await supabase.from('subject_classes').insert(links)
      if (insScErr) return { data: null, error: insScErr }
    }

    // Re-sync subject_teachers
    const { error: delStErr } = await supabase.from('subject_teachers').delete().eq('subject_id', id)
    if (delStErr) return { data: null, error: delStErr }
    if (input.co_teacher_ids && input.co_teacher_ids.length > 0) {
      const teachers = input.co_teacher_ids.map((tid) => ({
        subject_id: id,
        teacher_id: tid,
        role: 'co_teacher',
      }))
      const { error: insStErr } = await supabase.from('subject_teachers').insert(teachers)
      if (insStErr) return { data: null, error: insStErr }
    }

    return res
  },

  async delete(id: string) {
    return supabase.from('subjects').delete().eq('id', id)
  }
}
