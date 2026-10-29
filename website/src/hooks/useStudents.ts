import { useEffect, useState, useCallback, useMemo } from 'react'
import { studentsService } from '../services/students'
import type { Student, StudentInput } from '../services/students'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

export function useStudents() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<Student[]>([])
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([])
  const [subBatches, setSubBatches] = useState<{ id: string; name: string; class_id: string; classes?: { name: string } | null }[]>([])
  const [devices, setDevices] = useState<{ usn: string; mac_address: string }[]>([])
  
  // Filter States
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('')
  const [selectedBatchFilter, setSelectedBatchFilter] = useState<string>('')
  
  // Single Student Create Modal State
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newStudent, setNewStudent] = useState<StudentInput>({ usn: '', name: '', class_id: '', sub_batch_id: '' })

  // Edit Student Modal State
  const [showEditModal, setShowEditModal] = useState(false)
  const [editingStudent, setEditingStudent] = useState<Student | null>(null)
  const [editStudentForm, setEditStudentForm] = useState<StudentInput>({ usn: '', name: '', class_id: '', sub_batch_id: '' })

  // Bulk CSV/Spreadsheet Import Modal State
  const [showCsvModal, setShowCsvModal] = useState(false)
  const [csvLoading, setCsvLoading] = useState(false)
  const [csvError, setCsvError] = useState<string | null>(null)

  // Selection state for bulk operations
  const [selectedUsns, setSelectedUsns] = useState<string[]>([])
  const [bulkLoading, setBulkLoading] = useState(false)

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
      if (sb.data) setSubBatches(sb.data as unknown as typeof subBatches)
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
    auditService.logAction('STUDENT_ENROLLED', 'student', newStudent.usn.toUpperCase(), {
      name: newStudent.name,
      class_id: newStudent.class_id,
      sub_batch_id: newStudent.sub_batch_id || null,
    })
    loadData()
  }, [newStudent, loadData, toast])

  const openEditModal = useCallback((student: Student) => {
    setEditingStudent(student)
    setEditStudentForm({
      usn: student.usn,
      name: student.name,
      class_id: student.class_id || '',
      sub_batch_id: student.sub_batch_id || '',
    })
    setModalError(null)
    setShowEditModal(true)
  }, [])

  const saveEditStudent = useCallback(async () => {
    if (!editingStudent) return
    if (!editStudentForm.name.trim()) {
      setModalError('Student full name cannot be empty.')
      return
    }

    setModalLoading(true)
    setModalError(null)

    const { error } = await studentsService.update(editingStudent.usn, {
      name: editStudentForm.name,
      class_id: editStudentForm.class_id || null,
      sub_batch_id: editStudentForm.sub_batch_id || null,
    })

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowEditModal(false)
    setEditingStudent(null)
    setModalLoading(false)
    toast.success(`Student ${editingStudent.usn} updated successfully`)
    auditService.logAction('STUDENT_UPDATED', 'student', editingStudent.usn, {
      name: editStudentForm.name,
      class_id: editStudentForm.class_id || null,
      sub_batch_id: editStudentForm.sub_batch_id || null,
    })
    loadData()
  }, [editingStudent, editStudentForm, loadData, toast])

  const importStudentsBatch = useCallback(async (studentsToImport: StudentInput[]) => {
    setCsvLoading(true)
    setCsvError(null)

    try {
      if (studentsToImport.length === 0) {
        setCsvError('No valid students to import.')
        setCsvLoading(false)
        return false
      }

      const { error } = await studentsService.createBatch(studentsToImport)
      if (error) {
        setCsvError(error.message)
        return false
      } else {
        toast.success(`Successfully enrolled ${studentsToImport.length} students`)
        auditService.logAction('BULK_STUDENT_ENROLLED', 'students', null, {
          count: studentsToImport.length,
        })
        setShowCsvModal(false)
        await loadData()
        return true
      }
    } catch (e) {
      setCsvError((e as Error).message || 'Failed to import students.')
      return false
    } finally {
      setCsvLoading(false)
    }
  }, [loadData, toast])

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
      toast.error(`Failed to delete student: ${error.message}`)
    } else {
      toast.success(`Student ${usn} deleted successfully`)
      auditService.logAction('STUDENT_DELETED', 'student', usn)
      setSelectedUsns(prev => prev.filter(u => u !== usn))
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
      auditService.logAction('DEVICE_UNLINKED', 'device', usn)
      loadData()
    }
  }, [confirm, loadData, toast])

  // Bulk Selection Operations
  const toggleSelectStudent = useCallback((usn: string) => {
    setSelectedUsns(prev => 
      prev.includes(usn) ? prev.filter(u => u !== usn) : [...prev, usn]
    )
  }, [])

  const toggleSelectAll = useCallback((visibleUsns: string[]) => {
    setSelectedUsns(prev => {
      const allSelected = visibleUsns.every(u => prev.includes(u))
      if (allSelected) {
        return prev.filter(u => !visibleUsns.includes(u))
      }
      return Array.from(new Set([...prev, ...visibleUsns]))
    })
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedUsns([])
  }, [])

  const bulkAssignSection = useCallback(async (targetClassId: string | null, targetSubBatchId?: string | null) => {
    if (selectedUsns.length === 0) return
    setBulkLoading(true)

    const { error } = await studentsService.updateBatch(selectedUsns, {
      class_id: targetClassId || null,
      sub_batch_id: targetSubBatchId || null,
    })

    setBulkLoading(false)
    if (error) {
      toast.error(`Bulk section update failed: ${error.message}`)
      return
    }

    toast.success(`Updated section for ${selectedUsns.length} students`)
    auditService.logAction('BULK_SECTION_ASSIGNED', 'class', targetClassId || 'unassigned', {
      count: selectedUsns.length,
      sub_batch_id: targetSubBatchId || null,
    })
    setSelectedUsns([])
    loadData()
  }, [selectedUsns, loadData, toast])

  const bulkDeleteSelected = useCallback(async () => {
    if (selectedUsns.length === 0) return

    const confirmed = await confirm({
      title: `Delete ${selectedUsns.length} Students`,
      message: `Permanently delete ${selectedUsns.length} selected students? All associated attendance records and hardware device bindings will also be removed.`,
      confirmText: `Delete ${selectedUsns.length} Students`,
      danger: true,
    })

    if (!confirmed) return

    setBulkLoading(true)
    const { error } = await studentsService.deleteBatch(selectedUsns)
    setBulkLoading(false)

    if (error) {
      toast.error(`Bulk delete failed: ${error.message}`)
      return
    }

    toast.success(`Successfully deleted ${selectedUsns.length} students`)
    auditService.logAction('BULK_STUDENTS_DELETED', 'students', null, {
      count: selectedUsns.length,
    })
    setSelectedUsns([])
    loadData()
  }, [selectedUsns, confirm, loadData, toast])

  // Filtered Students
  const filteredStudents = useMemo(() => {
    let result = students

    // 1. Class / Section Filter
    if (selectedClassFilter === 'UNASSIGNED') {
      result = result.filter(s => !s.class_id)
    } else if (selectedClassFilter) {
      result = result.filter(s => s.class_id === selectedClassFilter)
    }

    // 2. Lab Sub-Batch Filter
    if (selectedBatchFilter === 'NO_BATCH') {
      result = result.filter(s => !s.sub_batch_id)
    } else if (selectedBatchFilter) {
      result = result.filter(s => s.sub_batch_id === selectedBatchFilter)
    }

    // 3. Search Query
    const q = searchQuery.toLowerCase().trim()
    if (!q) return result
    return result.filter(
      (s) =>
        s.usn.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.classes?.name?.toLowerCase().includes(q) ||
        s.sub_batches?.name?.toLowerCase().includes(q)
    )
  }, [students, selectedClassFilter, selectedBatchFilter, searchQuery])

  return {
    user,
    loading,
    students: filteredStudents,
    rawTotalCount: students.length,
    classes,
    subBatches,
    devices,
    searchQuery,
    setSearchQuery,
    selectedClassFilter,
    setSelectedClassFilter,
    selectedBatchFilter,
    setSelectedBatchFilter,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newStudent,
    setNewStudent,
    createStudent,
    showEditModal,
    setShowEditModal,
    editingStudent,
    editStudentForm,
    setEditStudentForm,
    openEditModal,
    saveEditStudent,
    showCsvModal,
    setShowCsvModal,
    csvLoading,
    csvError,
    setCsvError,
    importStudentsBatch,
    deleteStudent,
    unlinkDevice,
    selectedUsns,
    toggleSelectStudent,
    toggleSelectAll,
    clearSelection,
    bulkAssignSection,
    bulkDeleteSelected,
    bulkLoading,
    refreshStudents: loadData
  }
}
