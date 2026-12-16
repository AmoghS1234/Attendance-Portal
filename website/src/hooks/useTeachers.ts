import { useEffect, useState, useCallback, useMemo } from 'react'
import { teachersService } from '../services/teachers'
import type { TeacherItem, TeacherInput } from '../services/teachers'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'

export function useTeachers() {
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [teachers, setTeachers] = useState<TeacherItem[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newTeacher, setNewTeacher] = useState<TeacherInput>({ email: '', password: '', name: '', username: '' })

  // Edit Teacher State
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingTeacher, setEditingTeacher] = useState<TeacherItem | null>(null)
  const [editTeacherForm, setEditTeacherForm] = useState({ name: '', username: '' })

  const loadData = useCallback(async () => {
    try {
      const { data } = await teachersService.getAll()
      if (data) setTeachers(data as TeacherItem[])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const createTeacher = useCallback(async () => {
    if (!newTeacher.name || !newTeacher.email || !newTeacher.password || !newTeacher.username) {
      setModalError('Please fill in all fields, including username.')
      return
    }

    setModalLoading(true)
    setModalError(null)

    try {
      await teachersService.create(newTeacher)
      setShowModal(false)
      setNewTeacher({ email: '', password: '', name: '', username: '' })
      toast.success(`Faculty account created for ${newTeacher.name}`)
      loadData()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create teacher'
      setModalError(message)
    } finally {
      setModalLoading(false)
    }
  }, [newTeacher, loadData, toast])

  const deleteTeacher = useCallback(async (id: string, name?: string) => {
    const confirmed = await confirm({
      title: 'Delete Faculty Account',
      message: `Permanently delete ${name ? `faculty member "${name}"` : 'this teacher'}? Warning: this will also permanently delete all courses, sessions, and attendance records where they are the primary instructor. Reassign courses first if you want to keep attendance history.`,
      confirmText: 'Delete Faculty',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await teachersService.delete(id)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Faculty member deleted')
      loadData()
    }
  }, [confirm, loadData, toast])

  const openEditModal = useCallback((t: TeacherItem) => {
    setEditingTeacher(t)
    setEditTeacherForm({ name: t.name, username: t.username })
    setModalError(null)
    setShowEditModal(true)
  }, [])

  const saveEditTeacher = useCallback(async () => {
    if (!editingTeacher || !editTeacherForm.name.trim() || !editTeacherForm.username.trim()) {
      setModalError('Please fill in both name and username.')
      return
    }

    setModalLoading(true)
    setModalError(null)

    const { error } = await teachersService.update(editingTeacher.id, editTeacherForm)
    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowEditModal(false)
    setEditingTeacher(null)
    setModalLoading(false)
    toast.success('Faculty details updated successfully')
    loadData()
  }, [editingTeacher, editTeacherForm, loadData, toast])

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return teachers
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.username.toLowerCase().includes(q) ||
        (t.email && t.email.toLowerCase().includes(q))
    )
  }, [teachers, searchQuery])

  return {
    loading,
    teachers: filteredTeachers,
    rawCount: teachers.length,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newTeacher,
    setNewTeacher,
    createTeacher,
    deleteTeacher,
    showEditModal,
    setShowEditModal,
    editingTeacher,
    editTeacherForm,
    setEditTeacherForm,
    openEditModal,
    saveEditTeacher,
    refreshTeachers: loadData
  }
}
