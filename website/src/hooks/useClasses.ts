import { useEffect, useState, useCallback, useMemo } from 'react'
import { classesService } from '../services/classes'
import type { ClassItem, SubBatchItem } from '../services/classes'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'

export function useClasses() {
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [classes, setClasses] = useState<ClassItem[]>([])
  const [subBatches, setSubBatches] = useState<SubBatchItem[]>([])
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newClassName, setNewClassName] = useState('')

  // Sub-batch creation modal state
  const [showBatchModal, setShowBatchModal] = useState(false)
  const [selectedClassForBatch, setSelectedClassForBatch] = useState<ClassItem | null>(null)
  const [newBatchName, setNewBatchName] = useState('')

  // Editing state for Class
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null)
  const [editClassName, setEditClassName] = useState('')
  const [showEditClassModal, setShowEditClassModal] = useState(false)

  // Editing state for Sub-batch
  const [editingBatch, setEditingBatch] = useState<SubBatchItem | null>(null)
  const [editBatchName, setEditBatchName] = useState('')
  const [showEditBatchModal, setShowEditBatchModal] = useState(false)

  const loadData = useCallback(async () => {
    try {
      const [c, s, sb] = await Promise.all([
        classesService.getAll(),
        classesService.getStudentCounts(),
        classesService.getSubBatches()
      ])
      if (c.data) setClasses(c.data as ClassItem[])
      if (sb.data) setSubBatches(sb.data as SubBatchItem[])
      
      if (s.data) {
        const counts: Record<string, number> = {}
        s.data.forEach((student: { class_id: string | null }) => {
          if (student.class_id) {
            counts[student.class_id] = (counts[student.class_id] || 0) + 1
          }
        })
        setStudentCounts(counts)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const createClass = useCallback(async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await classesService.create(newClassName)

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewClassName('')
    setModalLoading(false)
    toast.success('Class created successfully')
    loadData()
  }, [newClassName, loadData, toast])

  const deleteClass = useCallback(async (id: string) => {
    const confirmed = await confirm({
      title: 'Delete Class',
      message: 'Permanently delete this class? Students in this class will be unassigned.',
      confirmText: 'Delete Class',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await classesService.delete(id)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success('Class deleted successfully')
      loadData()
    }
  }, [confirm, loadData, toast])

  const createSubBatch = useCallback(async () => {
    if (!selectedClassForBatch || !newBatchName.trim()) return
    setModalLoading(true)

    const { error } = await classesService.createSubBatch(selectedClassForBatch.id, newBatchName)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success(`Lab Batch "${newBatchName}" added to ${selectedClassForBatch.name}`)
      setShowBatchModal(false)
      setNewBatchName('')
      loadData()
    }
    setModalLoading(false)
  }, [selectedClassForBatch, newBatchName, loadData, toast])

  const deleteSubBatch = useCallback(async (batchId: string, batchName: string) => {
    const confirmed = await confirm({
      title: 'Delete Sub-Batch',
      message: `Permanently delete lab batch "${batchName}"? Students assigned to this batch will be unassigned.`,
      confirmText: 'Delete Batch',
      danger: true,
    })

    if (!confirmed) return

    const { error } = await classesService.deleteSubBatch(batchId)
    if (error) {
      toast.error(error.message)
    } else {
      toast.success(`Lab Batch "${batchName}" removed`)
      loadData()
    }
  }, [confirm, loadData, toast])

  const openEditClassModal = useCallback((c: ClassItem) => {
    setEditingClass(c)
    setEditClassName(c.name)
    setModalError(null)
    setShowEditClassModal(true)
  }, [])

  const saveEditClass = useCallback(async () => {
    if (!editingClass || !editClassName.trim()) return
    setModalLoading(true)
    setModalError(null)

    const { error } = await classesService.update(editingClass.id, editClassName)
    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowEditClassModal(false)
    setEditingClass(null)
    setEditClassName('')
    setModalLoading(false)
    toast.success('Class updated successfully')
    loadData()
  }, [editingClass, editClassName, loadData, toast])

  const openEditBatchModal = useCallback((b: SubBatchItem) => {
    setEditingBatch(b)
    setEditBatchName(b.name)
    setModalError(null)
    setShowEditBatchModal(true)
  }, [])

  const saveEditBatch = useCallback(async () => {
    if (!editingBatch || !editBatchName.trim()) return
    setModalLoading(true)
    setModalError(null)

    const { error } = await classesService.updateSubBatch(editingBatch.id, editBatchName)
    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowEditBatchModal(false)
    setEditingBatch(null)
    setEditBatchName('')
    setModalLoading(false)
    toast.success('Lab batch updated successfully')
    loadData()
  }, [editingBatch, editBatchName, loadData, toast])

  const filteredClasses = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return classes
    return classes.filter((c) => c.name.toLowerCase().includes(q))
  }, [classes, searchQuery])

  return {
    loading,
    classes: filteredClasses,
    subBatches,
    studentCounts,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newClassName,
    setNewClassName,
    createClass,
    deleteClass,
    showBatchModal,
    setShowBatchModal,
    selectedClassForBatch,
    setSelectedClassForBatch,
    newBatchName,
    setNewBatchName,
    createSubBatch,
    deleteSubBatch,
    editingClass,
    editClassName,
    setEditClassName,
    showEditClassModal,
    setShowEditClassModal,
    openEditClassModal,
    saveEditClass,
    editingBatch,
    editBatchName,
    setEditBatchName,
    showEditBatchModal,
    setShowEditBatchModal,
    openEditBatchModal,
    saveEditBatch,
    refreshClasses: loadData
  }
}
