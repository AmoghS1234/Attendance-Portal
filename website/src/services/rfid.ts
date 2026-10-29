import { supabase } from '../lib/supabase'

export interface RfidItem {
  tag_id: string
  subject_id: string
  sub_batch_id?: string | null
  label: string
  created_at: string
  subjects?: {
    name: string
    users?: { name: string } | null
    classes?: { name: string } | null
    subject_classes?: { class_id: string; classes?: { name: string } | null }[]
  } | null
  sub_batches?: {
    name: string
  } | null
}

export interface RfidSubjectOption {
  id: string
  name: string
  class_id: string
  users?: { name: string } | null
  classes?: { name: string } | null
  subject_classes?: { class_id: string; classes?: { name: string } | null }[]
}

export const rfidService = {
  async getAll() {
    return supabase
      .from('rfid_tags')
      .select('*, subjects(name, users!teacher_id(name), classes!class_id(name), subject_classes(class_id, classes!class_id(name))), sub_batches(name)')
      .order('created_at', { ascending: false })
  },

  async getSubjects() {
    return supabase
      .from('subjects')
      .select('id, name, class_id, users!teacher_id(name), classes!class_id(name), subject_classes(class_id, classes!class_id(name))')
  },

  async getSubBatches() {
    return supabase.from('sub_batches').select('id, name, class_id')
  },

  async mapTag(tagId: string, subjectId: string, label: string, subBatchId?: string | null) {
    return supabase.from('rfid_tags').upsert({
      tag_id: tagId.trim(),
      subject_id: subjectId,
      sub_batch_id: subBatchId || null,
      label: label.trim(),
    })
  },

  async delete(tagId: string) {
    return supabase.from('rfid_tags').delete().eq('tag_id', tagId).select()
  }
}
