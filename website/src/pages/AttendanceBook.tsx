import { useEffect, useState } from 'react'
import { BookOpen, Download, ChevronDown, Loader2, Pencil, PencilOff, Trash2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { exportAttendanceExcel } from '../lib/excel'
import { useAuth } from '../contexts/AuthContext'

interface SubjectOption {
  id: string
  name: string
  code: string
  class_id: string
  classes: any
}

interface AttendanceMatrix {
  students: { usn: string; name: string }[]
  sessions: { id: string; date: string; fullDate: string }[]
  records: Record<string, Set<string>> // session_id -> Set<usn>
}

export default function AttendanceBook() {
  const { user } = useAuth()
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [selectedSubject, setSelectedSubject] = useState<string>('')
  const [matrix, setMatrix] = useState<AttendanceMatrix | null>(null)
  const [loading, setLoading] = useState(true)
  const [matrixLoading, setMatrixLoading] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [toggling, setToggling] = useState<string | null>(null) // "sessionId-usn" being toggled

  useEffect(() => {
    fetchSubjects()
  }, [])

  useEffect(() => {
    if (selectedSubject) fetchMatrix()
  }, [selectedSubject])

  const fetchSubjects = async () => {
    const { data } = await supabase
      .from('subjects')
      .select('id, name, code, class_id, classes(name)')
      .order('name')

    if (data) {
      setSubjects(data as SubjectOption[])
      if (data.length > 0) setSelectedSubject(data[0].id)
    }
    setLoading(false)
  }

  const fetchMatrix = async () => {
    if (!selectedSubject) return
    setMatrixLoading(true)

    const subject = subjects.find(s => s.id === selectedSubject)
    if (!subject) { setMatrixLoading(false); return }

    const { data: studentsData } = await supabase
      .from('students')
      .select('usn, name')
      .eq('class_id', subject.class_id)
      .order('usn')

    const { data: sessionsData } = await supabase
      .from('sessions')
      .select('id, started_at')
      .eq('subject_id', selectedSubject)
      .eq('is_active', false)
      .order('started_at', { ascending: true })

    const sessionIds = sessionsData?.map(s => s.id) || []
    let attendanceData: any[] = []
    if (sessionIds.length > 0) {
      const { data } = await supabase
        .from('attendance')
        .select('session_id, usn')
        .in('session_id', sessionIds)

      if (data) attendanceData = data
    }

    const records: Record<string, Set<string>> = {}
    attendanceData.forEach(a => {
      if (!records[a.session_id]) records[a.session_id] = new Set()
      records[a.session_id].add(a.usn)
    })

    setMatrix({
      students: studentsData || [],
      sessions: (sessionsData || []).map((s) => ({
        id: s.id,
        date: new Date(s.started_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
        fullDate: new Date(s.started_at).toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
      })),
      records,
    })
    setMatrixLoading(false)
  }

  const toggleAttendance = async (sessionId: string, usn: string) => {
    if (!matrix) return
    const key = `${sessionId}-${usn}`
    setToggling(key)

    const isPresent = matrix.records[sessionId]?.has(usn)

    if (isPresent) {
      // Remove attendance
      const { data, error } = await supabase
        .from('attendance')
        .delete()
        .eq('session_id', sessionId)
        .eq('usn', usn)
        .select()

      if (error) {
        alert(error.message)
      } else if (!data || data.length === 0) {
        alert("Action blocked: Could not update the database.\n\nPlease run the updated RLS policy in Supabase SQL editor.")
      } else {
        // Update local state
        setMatrix(prev => {
          if (!prev) return prev
          const newRecords = { ...prev.records }
          const newSet = new Set(newRecords[sessionId])
          newSet.delete(usn)
          newRecords[sessionId] = newSet
          return { ...prev, records: newRecords }
        })
      }
    } else {
      // Add attendance
      const { data, error } = await supabase
        .from('attendance')
        .insert({ session_id: sessionId, usn })
        .select()

      if (error) {
        alert(error.message)
      } else if (!data || data.length === 0) {
        alert("Action blocked: Could not update the database.\n\nPlease run the updated RLS policy in Supabase SQL editor.")
      } else {
        setMatrix(prev => {
          if (!prev) return prev
          const newRecords = { ...prev.records }
          if (!newRecords[sessionId]) newRecords[sessionId] = new Set()
          const newSet = new Set(newRecords[sessionId])
          newSet.add(usn)
          newRecords[sessionId] = newSet
          return { ...prev, records: newRecords }
        })
      }
    }
    setToggling(null)
  }

  const deleteSession = async (sessionId: string) => {
    if (!window.confirm("Are you sure you want to permanently delete this session? All attendance records for this session will be lost.")) {
      return
    }

    const { error } = await supabase.from('sessions').delete().eq('id', sessionId)
    if (error) {
      alert("Failed to delete session: " + error.message)
    } else {
      // Re-fetch matrix to reflect deletion
      fetchMatrix()
    }
  }

  const handleExport = () => {
    if (!matrix || !selectedSubject) return
    const subject = subjects.find(s => s.id === selectedSubject)
    if (!subject) return

    const sessionDates = matrix.sessions.map(s => s.date)
    const rows = matrix.students.map(student => {
      const sessions: Record<string, boolean> = {}
      matrix.sessions.forEach(sess => {
        sessions[sess.date] = matrix.records[sess.id]?.has(student.usn) || false
      })
      const present = Object.values(sessions).filter(Boolean).length
      const total = matrix.sessions.length
      return {
        usn: student.usn,
        name: student.name,
        sessions,
        present,
        total,
        percentage: total > 0 ? (present / total) * 100 : 0,
      }
    })

    exportAttendanceExcel(rows, sessionDates, subject.name, subject.code, subject.classes?.name || 'Unknown')
  }

  const getPercentageColor = (pct: number) => {
    if (pct >= 75) return 'text-emerald-400'
    if (pct >= 60) return 'text-amber-400'
    return 'text-red-400'
  }

  const getPercentageBg = (pct: number) => {
    if (pct >= 75) return 'bg-emerald-500/10 border-emerald-500/20'
    if (pct >= 60) return 'bg-amber-500/10 border-amber-500/20'
    return 'bg-red-500/10 border-red-500/20'
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  )

  const subject = subjects.find(s => s.id === selectedSubject)

  // Compute per-session totals for footer
  const sessionTotals = matrix?.sessions.map(sess => {
    return matrix.students.filter(st => matrix.records[sess.id]?.has(st.usn)).length
  }) || []

  const totalStudents = matrix?.students.length || 0

  return (
    <div className="space-y-6 page-enter">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-900/30 to-zinc-900 border border-indigo-500/10 p-6 rounded-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-indigo-400" />
              Attendance Register
            </h1>
            <p className="text-indigo-200/60 mt-1 text-sm">
              {subject ? `${subject.code} · ${subject.name} · ${subject.classes?.name}` : 'Select a subject'}
              {matrix && matrix.sessions.length > 0 && ` · ${matrix.sessions.length} sessions · ${totalStudents} students`}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 bg-white/5 border border-white/10 backdrop-blur-xl rounded-lg text-white text-sm font-medium focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 transition-colors min-w-[200px]"
              >
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name} ({s.classes?.name})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-zinc-400 absolute right-2.5 top-2.5 pointer-events-none" />
            </div>

            <button
              onClick={() => setEditMode(!editMode)}
              className={`flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg transition-all duration-300 shrink-0 border ${
                editMode 
                  ? 'bg-gradient-to-r from-violet-500/20 to-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30 shadow-[0_0_15px_rgba(217,70,239,0.15)] hover:from-violet-500/30 hover:to-fuchsia-500/30' 
                  : 'bg-white/5 text-zinc-300 border-white/10 hover:bg-white/10'
              }`}
            >
              {editMode ? <PencilOff className="w-4 h-4" /> : <Pencil className="w-4 h-4" />}
              {editMode ? 'Exit Edit Mode' : 'Edit Mode'}
            </button>
            <button
              onClick={handleExport}
              disabled={!matrix || matrix.sessions.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
            >
              <Download className="w-4 h-4" /> Export
            </button>
          </div>
        </div>
      </div>

      {/* Attendance Matrix */}
      {matrixLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        </div>
      ) : !matrix || matrix.sessions.length === 0 ? (
        <div className="bg-black/40 border border-white/5 backdrop-blur-2xl rounded-2xl p-12 text-center shadow-2xl">
          <BookOpen className="w-12 h-12 text-zinc-600 mx-auto mb-4" />
          <p className="text-zinc-300 text-lg font-medium">No sessions recorded yet</p>
          <p className="text-zinc-500 text-sm mt-1">
            {subject ? `${subject.code} — ${subject.name}` : 'Select a subject to begin'}
          </p>
        </div>
      ) : (
        <div className="bg-black/40 border border-white/5 backdrop-blur-2xl rounded-2xl overflow-hidden flex flex-col shadow-2xl">
          {/* Click hint */}
          {user?.role !== 'admin' && editMode && (
            <div className="px-4 py-2 bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10 border-b border-fuchsia-500/20 text-xs text-fuchsia-300 font-medium flex items-center justify-center gap-2">
              <Pencil className="w-3.5 h-3.5" />
              Edit Mode Active: Click any cell to toggle attendance. Click the trash icon to delete a session.
            </div>
          )}
          <div className="max-h-[70vh] overflow-auto relative">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 z-30">
                {/* Session number row */}
                <tr className="border-b border-white/5">
                  <th className="text-center text-zinc-500 font-mono text-[10px] px-4 py-1.5 bg-black/60 backdrop-blur-xl sticky left-0 z-40 min-w-[50px]"></th>
                  <th className="text-left text-zinc-500 font-mono text-[10px] px-3 py-1.5 bg-black/60 backdrop-blur-xl sticky left-[50px] z-40 min-w-[110px]"></th>
                  <th className="text-left text-zinc-500 font-mono text-[10px] px-3 py-1.5 bg-black/60 backdrop-blur-xl sticky left-[160px] z-40 min-w-[140px]"></th>
                  {matrix.sessions.map((sess, i) => (
                    <th key={sess.id} className="text-center text-zinc-500 font-mono text-[10px] px-1 py-1.5 bg-black/60 backdrop-blur-xl" title={sess.fullDate}>
                      {editMode ? (
                        <button onClick={() => deleteSession(sess.id)} className="text-red-400 hover:text-red-300 p-0.5 rounded hover:bg-red-500/20 transition-colors mx-auto block" title="Delete this session">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        `S${i + 1}`
                      )}
                    </th>
                  ))}
                  <th className="text-center text-zinc-500 font-mono text-[10px] px-2 py-1.5 bg-black/60 backdrop-blur-xl" colSpan={3}></th>
                </tr>
                {/* Date headers */}
                <tr className="border-b border-white/10">
                  <th className="text-center text-zinc-300 font-semibold text-xs px-4 py-2.5 bg-black/60 backdrop-blur-xl sticky left-0 z-40 min-w-[50px]">#</th>
                  <th className="text-left text-zinc-300 font-semibold text-xs px-3 py-2.5 bg-black/60 backdrop-blur-xl sticky left-[50px] z-40 min-w-[110px]">USN</th>
                  <th className="text-left text-zinc-300 font-semibold text-xs px-3 py-2.5 bg-black/60 backdrop-blur-xl sticky left-[160px] z-40 min-w-[140px]">Student Name</th>
                  {matrix.sessions.map(sess => (
                    <th key={sess.id} className="text-center text-zinc-400 font-medium px-1 py-2.5 whitespace-nowrap text-[11px] bg-black/60 backdrop-blur-xl" title={sess.fullDate}>
                      {sess.date}
                    </th>
                  ))}
                  <th className="text-center text-zinc-300 font-semibold text-xs px-2 py-2.5 whitespace-nowrap bg-black/60 backdrop-blur-xl">P</th>
                  <th className="text-center text-zinc-300 font-semibold text-xs px-2 py-2.5 whitespace-nowrap bg-black/60 backdrop-blur-xl">T</th>
                  <th className="text-center text-zinc-300 font-semibold text-xs px-2 py-2.5 whitespace-nowrap bg-black/60 backdrop-blur-xl">%</th>
                </tr>
              </thead>
              <tbody>
                {matrix.students.map((student, idx) => {
                  const presentCount = matrix.sessions.filter(
                    sess => matrix.records[sess.id]?.has(student.usn)
                  ).length
                  const total = matrix.sessions.length
                  const pct = total > 0 ? (presentCount / total) * 100 : 0
                  const rowBg = idx % 2 === 0 ? 'bg-transparent' : 'bg-white/[0.02]'

                  return (
                    <tr key={student.usn} className={`border-b border-white/5 hover:bg-white/5 transition-colors`}>
                      <td className={`px-4 py-2 text-zinc-500 text-xs text-center ${rowBg} sticky left-0 z-20 border-r border-white/5 backdrop-blur-md`}>{idx + 1}</td>
                      <td className={`px-3 py-2 font-mono text-fuchsia-300 text-xs ${rowBg} sticky left-[50px] z-20 border-r border-white/5 backdrop-blur-md`}>{student.usn}</td>
                      <td className={`px-3 py-2 text-zinc-200 font-medium text-xs ${rowBg} sticky left-[160px] z-20 border-r border-white/5 backdrop-blur-md truncate max-w-[160px]`} title={student.name}>{student.name}</td>
                      {matrix.sessions.map(sess => {
                        const present = matrix.records[sess.id]?.has(student.usn)
                        const cellKey = `${sess.id}-${student.usn}`
                        const isToggling = toggling === cellKey

                        return (
                          <td key={sess.id} className="text-center px-0 py-0">
                            <button
                              onClick={() => toggleAttendance(sess.id, student.usn)}
                              disabled={!editMode || isToggling}
                              className={`w-full py-2 px-1 transition-all text-sm font-bold disabled:opacity-80 ${
                                !editMode 
                                  ? (present ? 'text-emerald-400/80 cursor-default' : 'text-zinc-600 cursor-default')
                                  : (present
                                      ? 'text-emerald-400 hover:bg-zinc-700/40 hover:text-red-400 cursor-pointer'
                                      : 'text-zinc-700 hover:bg-zinc-700/40 hover:text-emerald-400 cursor-pointer'
                                    )
                              }`}
                              title={!editMode ? undefined : (present ? `Mark ${student.usn} absent` : `Mark ${student.usn} present`)}
                            >
                              {isToggling ? '·' : present ? 'P' : 'A'}
                            </button>
                          </td>
                        )
                      })}
                      <td className="text-center px-2 py-2 font-bold text-white text-xs">{presentCount}</td>
                      <td className="text-center px-2 py-2 text-zinc-500 text-xs">{total}</td>
                      <td className="text-center px-2 py-2">
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-bold border ${getPercentageBg(pct)} ${getPercentageColor(pct)}`}>
                          {Math.round(pct)}%
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              {/* Summary footer */}
              <tfoot className="sticky bottom-0 z-30">
                <tr className="border-t border-white/10 bg-black/80 backdrop-blur-xl">
                  <td className="px-4 py-2.5 text-xs font-bold text-zinc-400 sticky left-0 z-40 bg-black/80 backdrop-blur-xl" colSpan={3}>
                    Per-session total
                  </td>
                  {sessionTotals.map((count, i) => (
                    <td key={i} className="text-center px-1 py-2.5 text-[11px] font-bold text-zinc-300 bg-black/80 backdrop-blur-xl">
                      {count}
                    </td>
                  ))}
                  <td className="text-center px-2 py-2.5 text-xs font-bold text-fuchsia-400 bg-black/80 backdrop-blur-xl">
                    {matrix.students.reduce((sum, st) => sum + matrix.sessions.filter(s => matrix.records[s.id]?.has(st.usn)).length, 0)}
                  </td>
                  <td className="text-center px-2 py-2.5 text-xs text-zinc-500 bg-black/80 backdrop-blur-xl">
                    {totalStudents * matrix.sessions.length}
                  </td>
                  <td className="text-center px-2 py-2.5 bg-black/80 backdrop-blur-xl">
                    {(() => {
                      const totalP = matrix.students.reduce((sum, st) => sum + matrix.sessions.filter(s => matrix.records[s.id]?.has(st.usn)).length, 0)
                      const totalAll = totalStudents * matrix.sessions.length
                      const avgPct = totalAll > 0 ? (totalP / totalAll) * 100 : 0
                      return (
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-bold border ${getPercentageBg(avgPct)} ${getPercentageColor(avgPct)}`}>
                          {Math.round(avgPct)}%
                        </span>
                      )
                    })()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
