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
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(null)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newSubject, setNewSubject] = useState<SubjectInput>({ 
    name: '', 
    code: '', 
    teacher_id: '', 
    class_id: '',
    class_ids: [],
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
      if (sub.error) {
        console.error('Failed to load courses:', sub.error)
        toast.error(`Error loading courses: ${sub.error.message}`)
      } else if (sub.data) {
        setSubjects(sub.data as unknown as SubjectItem[])
      }

      if (t.data) setTeachers(t.data)
      if (c.data) setClasses(c.data)
    } catch (err: unknown) {
      console.error('Failed to load subjects data:', err)
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    let isMounted = true
    const fetchData = async () => {
      try {
        const [sub, t, c] = await Promise.all([
          subjectsService.getAll(),
          subjectsService.getTeachers(),
          subjectsService.getClasses()
        ])
        if (!isMounted) return
        if (sub.error) {
          console.error('Failed to load courses:', sub.error)
        } else if (sub.data) {
          setSubjects(sub.data as unknown as SubjectItem[])
        }
        if (t.data) setTeachers(t.data)
        if (c.data) setClasses(c.data)
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    fetchData()
    return () => {
      isMounted = false
    }
  }, [])

  const openCreateModal = useCallback(() => {
    setEditingSubject(null)
    setNewSubject({ 
      name: '', 
      code: '', 
      teacher_id: '', 
      class_id: '',
      class_ids: [],
      additional_class_ids: [],
      co_teacher_ids: [] 
    })
    setModalError(null)
    setShowModal(true)
  }, [])

  const openEditModal = useCallback((subject: SubjectItem) => {
    setEditingSubject(subject)
    const linkedClassIds = Array.from(new Set([
      subject.class_id,
      ...(subject.subject_classes?.map(sc => sc.class_id) || [])
    ].filter(Boolean)))
    const coTeacherIds = subject.subject_teachers?.map(st => st.teacher_id).filter(Boolean) || []

    setNewSubject({
      name: subject.name,
      code: subject.code,
      teacher_id: subject.teacher_id,
      class_id: subject.class_id,
      class_ids: linkedClassIds,
      additional_class_ids: linkedClassIds.slice(1),
      co_teacher_ids: coTeacherIds
    })
    setModalError(null)
    setShowModal(true)
  }, [])

  const saveSubject = useCallback(async () => {
    const selectedClasses = newSubject.class_ids && newSubject.class_ids.length > 0
      ? newSubject.class_ids
      : (newSubject.class_id ? [newSubject.class_id, ...(newSubject.additional_class_ids || [])] : [])

    if (selectedClasses.length === 0) {
      setModalError('Please select at least one class / section for this course.')
      return
    }

    if (!newSubject.name.trim() || !newSubject.code.trim() || !newSubject.teacher_id) {
      setModalError('Please fill in course code, title, and lead faculty instructor.')
      return
    }

    setModalLoading(true)
    setModalError(null)

    const payload: SubjectInput = {
      ...newSubject,
      class_ids: selectedClasses,
      class_id: selectedClasses[0]
    }

    try {
      if (editingSubject) {
        const { error } = await subjectsService.update(editingSubject.id, payload)
        if (error) {
          setModalError(error.message)
          return
        }
        toast.success('Course updated successfully')
        auditService.logAction('COURSE_UPDATED', 'course', editingSubject.id, {
          name: payload.name,
          code: payload.code,
          class_ids: payload.class_ids,
        })
      } else {
        const { error } = await subjectsService.create(payload)
        if (error) {
          setModalError(error.message)
          return
        }
        toast.success('Course created successfully')
        auditService.logAction('COURSE_CREATED', 'course', null, {
          name: payload.name,
          code: payload.code,
          class_ids: payload.class_ids,
        })
      }

      setShowModal(false)
      setEditingSubject(null)
      setNewSubject({ name: '', code: '', teacher_id: '', class_id: '', class_ids: [], additional_class_ids: [], co_teacher_ids: [] })
      await loadData()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unexpected error saving course'
      setModalError(msg)
    } finally {
      setModalLoading(false)
    }
  }, [newSubject, editingSubject, loadData, toast])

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
        s.classes?.name?.toLowerCase().includes(q) ||
        s.subject_classes?.some(sc => sc.classes?.name?.toLowerCase().includes(q))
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
    editingSubject,
    openCreateModal,
    openEditModal,
    modalLoading,
    modalError,
    setModalError,
    newSubject,
    setNewSubject,
    createSubject: saveSubject,
    saveSubject,
    deleteSubject,
    refreshSubjects: loadData
  }
}
