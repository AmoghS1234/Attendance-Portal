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
  const [subBatches, setSubBatches] = useState<{ id: string; name: string; class_id: string }[]>([])
  const [devices, setDevices] = useState<{ usn: string; mac_address: string }[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('')
  
  // Single Student Modal State
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newStudent, setNewStudent] = useState<StudentInput>({ usn: '', name: '', class_id: '', sub_batch_id: '' })

  // Bulk CSV Import Modal State
  const [showCsvModal, setShowCsvModal] = useState(false)
  const [csvLoading, setCsvLoading] = useState(false)
  const [csvError, setCsvError] = useState<string | null>(null)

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
    auditService.logAction('STUDENT_ENROLLED', 'student', newStudent.usn.toUpperCase(), {
      name: newStudent.name,
      class_id: newStudent.class_id,
      sub_batch_id: newStudent.sub_batch_id || null,
    })
    loadData()
  }, [newStudent, loadData, toast])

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

  const importCsv = useCallback(async (targetClassId: string, csvText: string) => {
    setCsvLoading(true)
    setCsvError(null)

    try {
      const lines = csvText.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
      if (lines.length === 0) {
        setCsvError('The CSV file is empty.')
        setCsvLoading(false)
        return
      }

      // Detect header row
      let startIndex = 0
      const firstLine = lines[0].toLowerCase()
      if (firstLine.includes('usn') || firstLine.includes('roll') || firstLine.includes('name')) {
        startIndex = 1
      }

      const availableBatches = subBatches.filter(b => b.class_id === targetClassId)
      const parsedStudents: StudentInput[] = []

      for (let i = startIndex; i < lines.length; i++) {
        const parts = lines[i].split(',').map(p => p.trim().replace(/^["']|["']$/g, ''))
        if (parts.length < 2) continue

        const usn = parts[0].toUpperCase()
        const name = parts[1]
        const rawBatch = parts[2] ? parts[2].toLowerCase() : null

        let subBatchId: string | null = null
        if (rawBatch) {
          const matchedBatch = availableBatches.find(b => 
            b.name.toLowerCase() === rawBatch || 
            b.name.toLowerCase().includes(rawBatch)
          )
          if (matchedBatch) subBatchId = matchedBatch.id
        }

        if (usn && name) {
          parsedStudents.push({
            usn,
            name,
            class_id: targetClassId || null,
            sub_batch_id: subBatchId
          })
        }
      }

      if (parsedStudents.length === 0) {
        setCsvError('No valid student rows found in the CSV. Format: USN, Name, OptionalBatch')
        setCsvLoading(false)
        return
      }

      await importStudentsBatch(parsedStudents)
    } catch (e) {
      setCsvError((e as Error).message || 'Failed to parse CSV file.')
    } finally {
      setCsvLoading(false)
    }
  }, [subBatches, importStudentsBatch])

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
      auditService.logAction('STUDENT_DELETED', 'student', usn)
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

  const filteredStudents = useMemo(() => {
    let result = students
    if (selectedClassFilter === 'UNASSIGNED') {
      result = result.filter(s => !s.class_id)
    } else if (selectedClassFilter) {
      result = result.filter(s => s.class_id === selectedClassFilter)
    }
    const q = searchQuery.toLowerCase().trim()
    if (!q) return result
    return result.filter(
      (s) =>
        s.usn.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.classes?.name?.toLowerCase().includes(q) ||
        s.sub_batches?.name?.toLowerCase().includes(q)
    )
  }, [students, selectedClassFilter, searchQuery])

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
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newStudent,
    setNewStudent,
    createStudent,
    showCsvModal,
    setShowCsvModal,
    csvLoading,
    csvError,
    setCsvError,
    importCsv,
    importStudentsBatch,
    deleteStudent,
    unlinkDevice,
    refreshStudents: loadData
  }
}
