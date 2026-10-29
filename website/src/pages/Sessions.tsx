import { Search, CheckCircle, ChevronRight, X, Loader2, Plus, StopCircle } from 'lucide-react'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'
import type { Column } from '../components/DataTable'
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
    modalLoading,
    modalError,
    startSession,
    endSession
  } = useSessions()

  const formatSubjectClass = (sub?: { classes?: { name: string } | null; subject_classes?: { classes?: { name: string } | null }[] } | null) => {
    if (!sub) return '—'
    const primary = sub.classes?.name || ''
    const extras = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) || []
    if (extras.length > 0) {
      return primary ? `${primary} + ${extras.join(' + ')}` : extras.join(' + ')
    }
    return primary || '—'
  }

  const sessionColumns: Column<SessionItem>[] = [
    { header: 'Subject', accessor: (s) => <span className="font-medium text-foreground">{s.subjects?.name || 'Unknown'}</span> },
    { header: 'Class', accessor: (s) => <span className="text-muted-foreground">{formatSubjectClass(s.subjects)}</span> },
    { 
      header: 'Batch', 
      accessor: (s) => s.sub_batches?.name ? (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
          {s.sub_batches.name}
        </span>
      ) : (
        <span className="text-muted-foreground text-xs">All</span>
      ) 
    },
    { header: 'Date', accessor: (s) => <span className="text-muted-foreground">{new Date(s.started_at).toLocaleDateString()}</span> },
    { header: 'Time', accessor: (s) => <span className="text-muted-foreground">{new Date(s.started_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</span> },
    { 
      header: 'Status', 
      accessor: (s) => s.is_active ? (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-medium border border-amber-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span> In Progress
          </span>
          <button onClick={() => endSession(s.id)} className="text-red-400 hover:text-red-300 p-1 rounded-md hover:bg-red-400/10 transition-colors" title="End Session">
            <StopCircle className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-medium border border-emerald-500/20">
          <CheckCircle className="w-3.5 h-3.5" /> Completed
        </span>
      )
    },
    { 
      header: 'Students', 
      accessor: (s) => (
        <span className="px-2 py-1 rounded bg-secondary text-muted-foreground text-xs font-medium border border-border">
          {s.attendance[0]?.count || 0}
        </span>
      ) 
    },
    { 
      header: '', 
      accessor: (s) => (
        <button onClick={() => viewRoster(s)} className="flex items-center gap-1 text-primary hover:text-indigo-300 text-sm font-medium transition-colors float-right">
          Roster <ChevronRight className="w-4 h-4" />
        </button>
      ) 
    }
  ]

  const rosterColumns: Column<AttendanceRecord>[] = [
    { header: 'USN', accessor: (a) => <span className="font-mono text-indigo-300">{a.usn}</span> },
    { header: 'Name', accessor: (a) => <span className="text-foreground">{a.students?.name || '—'}</span> },
    { header: 'Time', accessor: (a) => <span className="text-muted-foreground">{new Date(a.submitted_at).toLocaleTimeString()}</span> },
  ]

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  )

  return (
    <div className="space-y-6 page-enter">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Sessions</h1>
          <p className="text-muted-foreground mt-1">View class attendance history and rosters</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-foreground text-sm font-semibold rounded-lg transition-colors"
        >
          <Plus className="w-4 h-4" /> Start Session
        </button>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        
        {/* Left Side: Sessions List */}
        <div className={`flex-1 space-y-4 ${selectedSession ? 'hidden lg:block lg:w-[60%]' : 'w-full'}`}>
          <div className="relative">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search subjects or classes..."
              className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
            />
          </div>

          <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
            <DataTable data={sessions} columns={sessionColumns} keyExtractor={(s) => s.id} emptyMessage="No sessions recorded yet" />
          </div>
        </div>

        {/* Right Side: Selected Roster */}
        {selectedSession && (
          <div className="flex-1 lg:w-[40%] bg-card border border-border backdrop-blur-md rounded-2xl flex flex-col max-h-[calc(100vh-12rem)] sticky top-6">
            <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-foreground">{selectedSession.subjects?.name}</h2>
                <p className="text-sm text-muted-foreground">{formatSubjectClass(selectedSession.subjects)} — {new Date(selectedSession.started_at).toLocaleString()}</p>
              </div>
              <button onClick={() => setSelectedSession(null)} className="p-2 text-muted-foreground hover:text-foreground bg-secondary rounded-lg transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto custom-scrollbar p-0">
              {loadingAttendance ? (
                <div className="flex justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500"></div>
                </div>
              ) : (
                <DataTable data={attendance} columns={rosterColumns} keyExtractor={(a) => a.id} emptyMessage="No students marked attendance." />
              )}
            </div>
          </div>
        )}

      </div>

      {/* Start Session Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Start New Session">
        <div className="space-y-4">
          {modalError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm">
              {modalError}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">
              Select Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value)
                setSelectedSubBatchId('')
              }}
              className="block w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary sm:text-sm"
            >
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({formatSubjectClass(sub)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1.5">
              Target Sub-Batch (Optional for Labs)
            </label>
            <select
              value={selectedSubBatchId}
              onChange={(e) => setSelectedSubBatchId(e.target.value)}
              className="block w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary sm:text-sm"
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
            <p className="text-[11px] text-muted-foreground mt-1">
              Select a sub-batch to restrict attendance to students in that lab practical group.
            </p>
          </div>

          <div className="pt-4 flex gap-3">
            <button
              onClick={() => setIsModalOpen(false)}
              className="flex-1 px-4 py-2 bg-secondary hover:bg-muted text-foreground text-sm font-medium rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={startSession}
              disabled={modalLoading || !selectedSubjectId}
              className="flex-1 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-foreground text-sm font-medium rounded-lg transition-colors flex justify-center items-center gap-2 disabled:opacity-50"
            >
              {modalLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              Start Now
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
