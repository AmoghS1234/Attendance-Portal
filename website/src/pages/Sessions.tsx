import { useEffect, useState } from 'react'
import { Search, CheckCircle, ChevronRight, X, Loader2, Plus, StopCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import DataTable from '../components/DataTable'
import Modal from '../components/Modal'
import type { Column } from '../components/DataTable'

export default function Sessions() {
  const [loading, setLoading] = useState(true)
  const [sessions, setSessions] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  // Roster view state
  const [selectedSession, setSelectedSession] = useState<any>(null)
  const [attendance, setAttendance] = useState<any[]>([])
  const [loadingAttendance, setLoadingAttendance] = useState(false)
  
  // New session state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [subjects, setSubjects] = useState<any[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

  useEffect(() => {
    fetchSessions()
  }, [])

  const fetchSessions = async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) return

    const { data: profile } = await supabase.from('users').select('role, id').eq('id', authUser.id).single()

    let query = supabase.from('sessions').select('*, subjects(name, classes(name)), attendance(count)').order('started_at', { ascending: false })
    let subjectQuery = supabase.from('subjects').select('id, name, classes(name)')
    
    // RLS handles this, but we can explicitly filter just in case
    if (profile?.role === 'teacher') {
      query = query.eq('subjects.teacher_id', profile.id)
      subjectQuery = subjectQuery.eq('teacher_id', profile.id)
    }

    const [{ data }, { data: subData }] = await Promise.all([
      query,
      subjectQuery
    ])

    if (data) {
      // Due to the way Supabase handles relations, subjects might be null if not matched
      const validSessions = profile?.role === 'teacher' ? data.filter(d => d.subjects) : data
      setSessions(validSessions)
    }
    if (subData) {
      setSubjects(subData)
      if (subData.length > 0) setSelectedSubjectId(subData[0].id)
    }
    setLoading(false)
  }

  const viewRoster = async (session: any) => {
    setSelectedSession(session)
    setLoadingAttendance(true)
    const { data } = await supabase
      .from('attendance')
      .select('*, students(name)')
      .eq('session_id', session.id)
      .order('submitted_at', { ascending: true })

    if (data) setAttendance(data)
    setLoadingAttendance(false)
  }

  const startSession = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('sessions').insert({
      subject_id: selectedSubjectId,
      is_active: true
    })

    if (error) {
      setModalError(error.message)
    } else {
      setIsModalOpen(false)
      fetchSessions()
    }
    setModalLoading(false)
  }

  const endSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to end this session?')) return
    const { error } = await supabase.from('sessions').update({ is_active: false, ended_at: new Date().toISOString() }).eq('id', sessionId)
    if (error) {
      alert("Failed to end session: " + error.message)
    } else {
      fetchSessions()
    }
  }

  const filteredSessions = sessions.filter(s => 
    s.subjects?.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.subjects?.classes?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const sessionColumns: Column<any>[] = [
    { header: 'Subject', accessor: (s) => <span className="font-medium text-foreground">{s.subjects?.name || 'Unknown'}</span> },
    { header: 'Class', accessor: (s) => <span className="text-muted-foreground">{s.subjects?.classes?.name || '—'}</span> },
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

  const rosterColumns: Column<any>[] = [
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
            <DataTable data={filteredSessions} columns={sessionColumns} keyExtractor={(s) => s.id} emptyMessage="No sessions recorded yet" />
          </div>
        </div>

        {/* Right Side: Selected Roster */}
        {selectedSession && (
          <div className="flex-1 lg:w-[40%] bg-card border border-border backdrop-blur-md rounded-2xl flex flex-col max-h-[calc(100vh-12rem)] sticky top-6">
            <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-foreground">{selectedSession.subjects?.name}</h2>
                <p className="text-sm text-muted-foreground">{selectedSession.subjects?.classes?.name} — {new Date(selectedSession.started_at).toLocaleString()}</p>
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
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="block w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary sm:text-sm"
            >
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.classes?.name})
                </option>
              ))}
            </select>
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
