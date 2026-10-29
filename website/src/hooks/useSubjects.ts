import { useEffect, useState, useCallback, useMemo } from 'react'
import { subjectsService } from '../services/subjects'
import type { SubjectItem, SubjectInput } from '../services/subjects'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

export function useSubjects() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [subjects, setSubjects] = useState<SubjectItem[]>([])
  const [teachers, setTeachers] = useState<{ id: string; name: string }[]>([])
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newSubject, setNewSubject] = useState<SubjectInput>({ 
    name: '', 
    code: '', 
    teacher_id: '', 
    class_id: '',
    additional_class_ids: [],
    co_teacher_ids: []
  })

  const loadData = useCallback(async () => {
    try {
      const [sub, t, c] = await Promise.all([
        subjectsService.getAll(),
        subjectsService.getTeachers(),
        subjectsService.getClasses()
      ])
      if (sub.data) setSubjects(sub.data as unknown as SubjectItem[])
      if (t.data) setTeachers(t.data)
      if (c.data) setClasses(c.data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const createSubject = useCallback(async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await subjectsService.create(newSubject)

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewSubject({ name: '', code: '', teacher_id: '', class_id: '', additional_class_ids: [], co_teacher_ids: [] })
    setModalLoading(false)
    toast.success('Subject created successfully')
    auditService.logAction('COURSE_CREATED', 'course', null, {
      name: newSubject.name,
      code: newSubject.code,
      class_id: newSubject.class_id,
      teacher_id: newSubject.teacher_id,
    })
    loadData()
  }, [newSubject, loadData, toast])

  const deleteSubject = useCallback(async (id: string) => {
    const confirmed = await confirm({
      title: 'Delete Subject',
      message: 'Permanently delete this subject? All associated RFID tags and past sessions will also be removed.',
      confirmText: 'Delete Subject',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await subjectsService.delete(id)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Subject deleted successfully')
      auditService.logAction('COURSE_DELETED', 'course', id)
      loadData()
    }
  }, [confirm, loadData, toast])

  const filteredSubjects = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return subjects
    return subjects.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.code?.toLowerCase().includes(q) ||
        s.users?.name?.toLowerCase().includes(q) ||
        s.classes?.name?.toLowerCase().includes(q)
    )
  }, [subjects, searchQuery])

  return {
    user,
    loading,
    subjects: filteredSubjects,
    teachers,
    classes,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newSubject,
    setNewSubject,
    createSubject,
    deleteSubject,
    refreshSubjects: loadData
  }
}
