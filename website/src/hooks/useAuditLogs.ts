import { useEffect, useState, useCallback, useMemo } from 'react'
import { auditService } from '../services/audit'
import type { AuditLogItem } from '../services/audit'
import { useAuth } from '../contexts/AuthContext'

export function useAuditLogs() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [selectedAction, setSelectedAction] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState<string>('')

  const loadData = useCallback(async () => {
    try {
      const { data, error } = await auditService.getLogs({
        limit: 150,
        action: selectedAction || undefined
      })
      if (!error && data) {
        setLogs(data as unknown as AuditLogItem[])
      }
    } finally {
      setLoading(false)
    }
  }, [selectedAction])

  const manualRefresh = useCallback(() => {
    setLoading(true)
    loadData()
  }, [loadData])

  useEffect(() => {
    loadData()
  }, [loadData])

  const filteredLogs = useMemo(() => {
    const q = searchQuery.toLowerCase().trim()
    if (!q) return logs

    return logs.filter((log) => {
      const facultyName = log.users?.name?.toLowerCase() || ''
      const actionName = log.action.toLowerCase()
      const entityId = log.entity_id?.toLowerCase() || ''
      const detailsStr = JSON.stringify(log.details || {}).toLowerCase()

      return (
        facultyName.includes(q) ||
        actionName.includes(q) ||
        entityId.includes(q) ||
        detailsStr.includes(q)
      )
    })
  }, [logs, searchQuery])

  return {
    user,
    loading,
    logs: filteredLogs,
    totalCount: logs.length,
    selectedAction,
    setSelectedAction,
    searchQuery,
    setSearchQuery,
    refresh: manualRefresh
  }
}
