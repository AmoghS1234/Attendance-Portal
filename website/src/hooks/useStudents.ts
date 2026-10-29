import { useEffect, useState, useCallback, useMemo } from 'react'
import { studentsService } from '../services/students'
import type { Student, StudentInput } from '../services/students'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'

export function useStudents() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<Student[]>([])
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([])
  const [subBatches, setSubBatches] = useState<{ id: string; name: string; class_id: string }[]>([])
  const [devices, setDevices] = useState<{ usn: string; mac_address: string }[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newStudent, setNewStudent] = useState<StudentInput>({ usn: '', name: '', class_id: '', sub_batch_id: '' })

  const loadData = useCallback(async () => {
    try {
      const [s, c, sb, d] = await Promise.all([
        studentsService.getAll(),
        studentsService.getClasses(),
        studentsService.getSubBatches(),
        studentsService.getDevices(),
      ])
      if (s.data) setStudents(s.data as unknown as Student[])
      if (c.data) setClasses(c.data)
      if (sb.data) setSubBatches(sb.data)
      if (d.data) setDevices(d.data)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const createStudent = useCallback(async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await studentsService.create(newStudent)

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewStudent({ usn: '', name: '', class_id: '', sub_batch_id: '' })
    setModalLoading(false)
    toast.success(`Student ${newStudent.usn.toUpperCase()} enrolled successfully`)
    loadData()
  }, [newStudent, loadData, toast])

  const deleteStudent = useCallback(async (usn: string) => {
    const confirmed = await confirm({
      title: 'Delete Student Record',
      message: `Permanently delete student ${usn}? All associated device bindings and attendance history will also be removed.`,
      confirmText: 'Delete Student',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await studentsService.delete(usn)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success(`Student ${usn} deleted`)
      loadData()
    }
  }, [confirm, loadData, toast])

  const unlinkDevice = useCallback(async (usn: string) => {
    const confirmed = await confirm({
      title: 'Unlink Hardware Device',
      message: `Unlink registered device for student ${usn}? They will be able to register a new device next time they mark attendance.`,
      confirmText: 'Unlink Device',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await studentsService.unlinkDevice(usn)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success(`Device unlinked for ${usn}`)
      loadData()
    }
  }, [confirm, loadData, toast])

  const filteredStudents = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return students
    return students.filter(
      (s) =>
        s.usn.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.classes?.name?.toLowerCase().includes(q) ||
        s.sub_batches?.name?.toLowerCase().includes(q)
    )
  }, [students, searchQuery])

  return {
    user,
    loading,
    students: filteredStudents,
    classes,
    subBatches,
    devices,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newStudent,
    setNewStudent,
    createStudent,
    deleteStudent,
    unlinkDevice,
    refreshStudents: loadData
  }
}
