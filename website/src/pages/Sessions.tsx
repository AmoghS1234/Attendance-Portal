import { Search, CheckCircle, ChevronRight, X, Loader2, Plus, StopCircle } from 'lucide-react'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'
import type { Column } from '../components/DataTable'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useSessions } from '../hooks/useSessions'
import type { SessionItem, AttendanceRecord } from '../services/sessions'

export default function Sessions() {
  const {
    loading,
    sessions,
    searchQuery,
    setSearchQuery,
    selectedSession,
    setSelectedSession,
    attendance,
    loadingAttendance,
    viewRoster,
    isModalOpen,
    setIsModalOpen,
    subjects,
    subBatches,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubBatchId,
    setSelectedSubBatchId,
    sessionDate,
    setSessionDate,
    modalLoading,
    modalError,
    startSession,
    endSession
  } = useSessions()

  const formatSubjectClass = (sub?: { classes?: { name: string } | null; subject_classes?: { classes?: { name: string } | null }[] } | null) => {
    if (!sub) return '—'
    const extras = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) as string[] || []
    const all = sub.classes?.name ? [sub.classes.name, ...extras] : extras
    const unique = Array.from(new Set(all))
    return unique.length > 0 ? unique.join(' + ') : '—'
  }

  const sessionColumns: Column<SessionItem>[] = [
    { 
      header: 'Course', 
      accessor: (s) => <span className="font-semibold text-foreground text-sm">{s.subjects?.name || 'Unknown'}</span> 
    },
    { 
      header: 'Class / Section', 
      accessor: (s) => <span className="text-xs text-muted-foreground">{formatSubjectClass(s.subjects)}</span> 
    },
    { 
      header: 'Lab Batch', 
      accessor: (s) => s.sub_batches?.name ? (
        <Badge variant="default" size="sm">{s.sub_batches.name}</Badge>
      ) : (
        <span className="text-muted-foreground text-xs">All Students</span>
      ) 
    },
    { 
      header: 'Session Date', 
      accessor: (s) => <span className="text-xs text-muted-foreground">{new Date(s.started_at).toLocaleDateString()}</span> 
    },
    { 
      header: 'Time', 
      accessor: (s) => <span className="text-xs text-muted-foreground">{new Date(s.started_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span> 
    },
    { 
      header: 'Status', 
      accessor: (s) => s.is_active ? (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-500 text-xs font-semibold border border-amber-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span> Live
          </span>
          <button 
            onClick={() => endSession(s.id)} 
            className="text-destructive hover:bg-destructive/10 p-1 rounded transition-colors" 
            title="End Session"
          >
            <StopCircle className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground text-xs font-medium border border-border">
          <CheckCircle className="w-3.5 h-3.5 text-muted-foreground" /> Closed
        </span>
      )
    },
    { 
      header: 'Attendance', 
      accessor: (s) => (
        <Badge variant="secondary" size="sm">
          {s.attendance[0]?.count || 0} students
        </Badge>
      ) 
    },
    { 
      header: '', 
      accessor: (s) => (
        <button 
          onClick={() => viewRoster(s)} 
          className="flex items-center gap-1 text-primary hover:text-primary/80 text-xs font-semibold transition-colors float-right"
        >
          Roster <ChevronRight className="w-3.5 h-3.5" />
        </button>
      ) 
    }
  ]

  const rosterColumns: Column<AttendanceRecord>[] = [
    { 
      header: 'USN', 
      accessor: (a) => <span className="font-mono text-xs font-semibold text-primary">{a.usn}</span> 
    },
    { 
      header: 'Student Name', 
      accessor: (a) => <span className="text-sm font-medium text-foreground">{a.students?.name || '—'}</span> 
    },
    { 
      header: 'Timestamp', 
      accessor: (a) => <span className="text-xs text-muted-foreground">{new Date(a.submitted_at).toLocaleTimeString()}</span> 
    },
  ]

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  )

  return (
    <div className="space-y-6 page-enter">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Class Sessions</h1>
            <Badge variant="secondary" size="sm">{sessions.length} Recorded</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Audit logs of classroom hardware appliance sessions and recorded class lectures
          </p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setSelectedSubBatchId('')
            setIsModalOpen(true)
          }}
        >
          Record Class
        </Button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Left Side: Sessions Table */}
        <div className={`w-full transition-all duration-300 ${selectedSession ? 'lg:w-[60%]' : 'w-full'} space-y-4`}>
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subjects or classes..."
              className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
            />
          </div>

          <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
            <DataTable data={sessions} columns={sessionColumns} keyExtractor={(s) => s.id} emptyMessage="No sessions found" />
          </div>
        </div>

        {/* Right Side: Selected Roster */}
        {selectedSession && (
          <div className="flex-1 lg:w-[40%] bg-card border border-border rounded-xl flex flex-col max-h-[calc(100vh-12rem)] sticky top-6 shadow-xs">
            <div className="p-5 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-foreground">{selectedSession.subjects?.name}</h2>
                <p className="text-xs text-muted-foreground">{formatSubjectClass(selectedSession.subjects)} — {new Date(selectedSession.started_at).toLocaleString()}</p>
              </div>
              <button 
                onClick={() => setSelectedSession(null)} 
                className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-secondary rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-border bg-secondary/30 flex items-center justify-between">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Checked-In Students
              </span>
              <Badge variant="primary" size="sm">
                {attendance.length} Total
              </Badge>
            </div>

            <div className="flex-1 overflow-y-auto">
              {loadingAttendance ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : (
                <DataTable
                  data={attendance}
                  columns={rosterColumns}
                  keyExtractor={(a) => a.id}
                  emptyMessage="No students checked in yet"
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* Start / Record Session Modal */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title="Record Class Session"
        subtitle="Log a completed lecture or practical lab into the Attendance Register"
      >
        <div className="space-y-4">
          {modalError && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive p-3 rounded-lg text-xs font-medium">
              {modalError}
            </div>
          )}

          {/* Workflow Architecture Notice */}
          <div className="p-3 bg-secondary/50 border border-border rounded-lg text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Web Portal: Manual Register Log
              </span>
              <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider bg-card border border-border px-1.5 py-0.5 rounded">
                Portal Mode
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-normal">
              Physical classroom appliances automatically start and collect live attendance when the teacher taps their RFID card. Use this form to record a completed class session into the register.
            </p>
          </div>

          {/* Operation Mode Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Operation Mode
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-secondary rounded-lg border border-border">
              <div
                className="py-2 px-3 text-xs font-semibold rounded-md bg-card text-foreground shadow-xs border border-border text-center"
              >
                Record Class Session
              </div>
              <div
                className="py-2 px-3 text-xs font-semibold rounded-md text-muted-foreground/60 text-center flex items-center justify-center gap-1.5 cursor-not-allowed select-none bg-muted/30"
                title="Field appliances are triggered physically via RFID tap in classrooms. Remote web initiation is currently in development."
              >
                <span>Remote Trigger</span>
                <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  In Dev
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Subject / Course *
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value)
                setSelectedSubBatchId('')
              }}
              className="block w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary text-sm"
            >
              <option value="">— Select Academic Course —</option>
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({formatSubjectClass(sub)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Target Sub-Batch (Optional for Labs)
            </label>
            <select
              value={selectedSubBatchId}
              onChange={(e) => setSelectedSubBatchId(e.target.value)}
              className="block w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary text-sm"
            >
              <option value="">— Entire Class (All Batches) —</option>
              {(() => {
                const selSub = subjects.find(s => s.id === selectedSubjectId)
                const allowedClassIds = new Set<string>()
                if (selSub?.class_id) allowedClassIds.add(selSub.class_id)
                selSub?.subject_classes?.forEach(sc => { if (sc.class_id) allowedClassIds.add(sc.class_id) })
                return subBatches
                  .filter(b => allowedClassIds.has(b.class_id))
                  .map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))
              })()}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Session Date &amp; Time (Optional)
            </label>
            <input
              type="datetime-local"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="block w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary text-sm font-mono"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Defaults to right now if left blank. Used for logging previous lectures or historical registers.
            </p>
          </div>

          <div className="pt-3 flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              isLoading={modalLoading}
              disabled={!selectedSubjectId}
              onClick={startSession}
            >
              Record Class Session
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
