import { ShieldCheck, Search, RefreshCw, Loader2, Calendar } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useAuditLogs } from '../hooks/useAuditLogs'
import type { AuditLogItem } from '../services/audit'

export default function AuditLogs() {
  const {
    loading,
    logs,
    totalCount,
    selectedAction,
    setSelectedAction,
    searchQuery,
    setSearchQuery,
    refresh
  } = useAuditLogs()

  const getActionBadge = (action: string) => {
    switch (action) {
      case 'ATTENDANCE_OVERRIDE':
        return <Badge variant="warning" size="sm">Attendance Override</Badge>
      case 'SESSION_STARTED':
        return <Badge variant="default" size="sm">Session Started</Badge>
      case 'SESSION_ENDED':
        return <Badge variant="secondary" size="sm">Session Ended</Badge>
      case 'SESSION_DELETED':
      case 'STUDENT_DELETED':
      case 'COURSE_DELETED':
      case 'TAG_DELETED':
        return <Badge variant="destructive" size="sm">{action.replace('_', ' ')}</Badge>
      case 'STUDENT_ENROLLED':
      case 'BULK_STUDENT_ENROLLED':
      case 'DEVICE_REGISTERED':
      case 'COURSE_CREATED':
      case 'TAG_MAPPED':
        return <Badge variant="success" size="sm">{action.replace(/_/g, ' ')}</Badge>
      case 'DEVICE_UNLINKED':
        return <Badge variant="warning" size="sm">Device Unlinked</Badge>
      default:
        return <Badge variant="secondary" size="sm">{action}</Badge>
    }
  }

  const formatDetails = (details: Record<string, unknown>) => {
    if (!details || Object.keys(details).length === 0) return '—'

    return (
      <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
        {Object.entries(details).map(([key, val]) => {
          if (val === null || val === undefined) return null
          return (
            <span key={key} className="bg-secondary/70 border border-border px-1.5 py-0.5 rounded text-muted-foreground">
              <strong className="text-foreground">{key}:</strong> {String(val)}
            </span>
          )
        })}
      </div>
    )
  }

  const columns: Column<AuditLogItem>[] = [
    {
      header: 'Timestamp',
      accessor: (log) => (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground whitespace-nowrap">
          <Calendar className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
          <span>
            {new Date(log.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}{' '}
            <span className="font-mono text-foreground font-medium">
              {new Date(log.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
          </span>
        </div>
      )
    },
    {
      header: 'Instructor / Actor',
      accessor: (log) => log.users ? (
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-primary/10 text-primary font-bold text-[10px] flex items-center justify-center shrink-0 border border-primary/20">
            {log.users.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
          </div>
          <div>
            <span className="font-semibold text-foreground text-xs block leading-tight">{log.users.name}</span>
            <span className="text-[10px] text-muted-foreground capitalize">{log.users.role}</span>
          </div>
        </div>
      ) : (
        <span className="text-xs text-muted-foreground italic">System / Deleted User</span>
      )
    },
    {
      header: 'Action Taken',
      accessor: (log) => getActionBadge(log.action)
    },
    {
      header: 'Target Entity',
      accessor: (log) => (
        <div className="text-xs">
          <span className="font-semibold uppercase tracking-wider text-[10px] text-muted-foreground block">
            {log.entity_type}
          </span>
          {log.entity_id ? (
            <span className="font-mono text-xs text-foreground font-medium truncate max-w-[120px] block" title={log.entity_id}>
              {log.entity_id}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </div>
      )
    },
    {
      header: 'Audit Payload Details',
      accessor: (log) => formatDetails(log.details)
    }
  ]

  return (
    <div className="space-y-6 page-enter">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-primary" />
              Teacher Action Audit Trail
            </h1>
            <Badge variant="secondary" size="sm">{totalCount} Events</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Immutable compliance record of attendance overrides, session deletions, device unlinking, and course operations
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={<RefreshCw className="w-3.5 h-3.5" />}
          onClick={refresh}
        >
          Refresh Log
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by instructor, USN, course, or action details..."
            className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-foreground placeholder-muted-foreground text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <select
            value={selectedAction}
            onChange={(e) => setSelectedAction(e.target.value)}
            className="px-3 py-2 bg-card border border-border rounded-lg text-foreground text-xs font-medium focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          >
            <option value="">All Action Types</option>
            <option value="ATTENDANCE_OVERRIDE">Attendance Overrides</option>
            <option value="SESSION_STARTED">Session Started</option>
            <option value="SESSION_ENDED">Session Closed</option>
            <option value="SESSION_DELETED">Session Deleted</option>
            <option value="DEVICE_UNLINKED">Device Unlinked</option>
            <option value="STUDENT_ENROLLED">Student Enrolled</option>
            <option value="BULK_STUDENT_ENROLLED">Bulk CSV Enrollment</option>
            <option value="COURSE_CREATED">Course Created</option>
            <option value="COURSE_DELETED">Course Deleted</option>
            <option value="TAG_MAPPED">RFID Mapped</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
          <DataTable
            data={logs}
            columns={columns}
            keyExtractor={(l) => l.id}
            emptyMessage="No audit records match your filters."
          />
        </div>
      )}
    </div>
  )
}

