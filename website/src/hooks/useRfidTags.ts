import { useEffect, useState, useCallback, useMemo } from 'react'
import { rfidService } from '../services/rfid'
import type { RfidItem, RfidSubjectOption } from '../services/rfid'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import { useConfirm } from '../contexts/ConfirmContext'
import { auditService } from '../services/audit'

export function useRfidTags() {
  const { user } = useAuth()
  const toast = useToast()
  const confirm = useConfirm()

  const [loading, setLoading] = useState(true)
  const [tags, setTags] = useState<RfidItem[]>([])
  const [subjects, setSubjects] = useState<RfidSubjectOption[]>([])
  const [subBatches, setSubBatches] = useState<{ id: string; name: string; class_id: string }[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newTag, setNewTag] = useState({ tag_id: '', subject_id: '', sub_batch_id: '', label: '' })

  const loadData = useCallback(async () => {
    try {
      const [tagRes, subRes, batchRes] = await Promise.all([
        rfidService.getAll(),
        rfidService.getSubjects(),
        rfidService.getSubBatches()
      ])
      if (tagRes.data) setTags(tagRes.data as unknown as RfidItem[])
      if (subRes.data) {
        setSubjects(subRes.data as unknown as RfidSubjectOption[])
      }
      if (batchRes.data) {
        setSubBatches(batchRes.data)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const createTag = useCallback(async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await rfidService.mapTag(
      newTag.tag_id,
      newTag.subject_id,
      newTag.label,
      newTag.sub_batch_id || null
    )

    if (error) {
      setModalError(error.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewTag({ tag_id: '', subject_id: '', sub_batch_id: '', label: '' })
    setModalLoading(false)
    toast.success('RFID Card mapped successfully')
    auditService.logAction('TAG_MAPPED', 'rfid_tag', newTag.tag_id.trim(), {
      subject_id: newTag.subject_id,
      label: newTag.label,
      sub_batch_id: newTag.sub_batch_id || null,
    })
    loadData()
  }, [newTag, loadData, toast])

  const deleteTag = useCallback(async (tagId: string) => {
    const confirmed = await confirm({
      title: 'Delete RFID Card Mapping',
      message: `Remove RFID tag ${tagId}? The physical card will no longer launch attendance sessions.`,
      confirmText: 'Delete Mapping',
      danger: true,
    })

    if (!confirmed) return

    const { data, error } = await rfidService.delete(tagId)
    if (error) {
      toast.error(error.message)
    } else if (!data || data.length === 0) {
      toast.error('Deletion failed. You may not have permission to delete this tag.')
    } else {
      toast.success('RFID tag mapping removed')
      auditService.logAction('TAG_DELETED', 'rfid_tag', tagId)
      loadData()
    }
  }, [confirm, loadData, toast])

  const filteredTags = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return tags
    return tags.filter(
      (t) =>
        t.tag_id.toLowerCase().includes(q) ||
        t.label.toLowerCase().includes(q) ||
        t.subjects?.name?.toLowerCase().includes(q) ||
        t.sub_batches?.name?.toLowerCase().includes(q)
    )
  }, [tags, searchQuery])

  return {
    user,
    loading,
    tags: filteredTags,
    subjects,
    subBatches,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newTag,
    setNewTag,
    createTag,
    deleteTag,
    refreshTags: loadData
  }
}
