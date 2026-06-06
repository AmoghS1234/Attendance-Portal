import { useEffect, useState } from 'react'
import { BookOpen, Download, ChevronDown, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { exportAttendanceExcel } from '../lib/excel'

interface SubjectOption {
  id: string
  name: string
  code: string
  class_id: string
  classes: any
}

interface AttendanceMatrix {
  students: { usn: string; name: string }[]
  sessions: { id: string; date: string }[]
  records: Record<string, Set<string>> // session_id -> Set<usn>
}

export default function AttendanceBook() {
  const [subjects, setSubjects] = useState<SubjectOption[]>([])
  const [selectedSubject, setSelectedSubject] = useState<string>('')
  const [matrix, setMatrix] = useState<AttendanceMatrix | null>(null)
  const [loading, setLoading] = useState(true)
  const [matrixLoading, setMatrixLoading] = useState(false)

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

    // Fetch students in this subject's class
    const { data: studentsData } = await supabase
      .from('students')
      .select('usn, name')
      .eq('class_id', subject.class_id)
      .order('usn')

    // Fetch completed sessions for this subject
    const { data: sessionsData } = await supabase
      .from('sessions')
      .select('id, started_at')
      .eq('subject_id', selectedSubject)
      .eq('is_active', false)
      .order('started_at', { ascending: true })

    // Fetch all attendance records for these sessions
    const sessionIds = sessionsData?.map(s => s.id) || []
    let attendanceData: any[] = []
    if (sessionIds.length > 0) {
      const { data } = await supabase
        .from('attendance')
        .select('session_id, usn')
        .in('session_id', sessionIds)

      if (data) attendanceData = data
    }

    // Build lookup: session_id -> Set<usn>
    const records: Record<string, Set<string>> = {}
    attendanceData.forEach(a => {
      if (!records[a.session_id]) records[a.session_id] = new Set()
      records[a.session_id].add(a.usn)
    })

    setMatrix({
      students: studentsData || [],
      sessions: (sessionsData || []).map(s => ({
        id: s.id,
        date: new Date(s.started_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        }),
      })),
      records,
    })
    setMatrixLoading(false)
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

  return (
    <div className="space-y-6 page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-indigo-400" />
            Attendance Book
          </h1>
          <p className="text-zinc-400 mt-1">View and export the attendance register</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Subject Selector */}
          <div className="relative">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-lg text-zinc-200 text-sm font-medium focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors min-w-[200px]"
            >
              {subjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name} ({s.classes?.name})
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-zinc-500 absolute right-2.5 top-2.5 pointer-events-none" />
          </div>

          {/* Export Button */}
          <button
            onClick={handleExport}
            disabled={!matrix || matrix.sessions.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Download className="w-4 h-4" /> Excel
          </button>
        </div>
      </div>

      {/* Attendance Matrix */}
      {matrixLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        </div>
      ) : !matrix || matrix.sessions.length === 0 ? (
        <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-2xl p-12 text-center">
          <BookOpen className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
          <p className="text-zinc-400 text-lg font-medium">No sessions recorded yet</p>
          <p className="text-zinc-500 text-sm mt-1">
            {subject ? `${subject.code} — ${subject.name}` : 'Select a subject to begin'}
          </p>
        </div>
      ) : (
        <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-2xl overflow-hidden flex flex-col">
          <div className="max-h-[65vh] overflow-auto relative">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-30 bg-black">
                <tr className="border-b border-zinc-800">
                  <th className="text-left text-zinc-400 font-semibold px-4 py-3 bg-black sticky left-0 z-40 min-w-[80px]">#</th>
                  <th className="text-left text-zinc-400 font-semibold px-4 py-3 bg-black sticky left-[80px] z-40 min-w-[100px]">USN</th>
                  <th className="text-left text-zinc-400 font-semibold px-4 py-3 bg-black sticky left-[180px] z-40 min-w-[140px]">Name</th>
                  {matrix.sessions.map(sess => (
                    <th key={sess.id} className="text-center text-zinc-500 font-medium px-2 py-3 whitespace-nowrap text-xs bg-black">
                      {sess.date}
                    </th>
                  ))}
                  <th className="text-center text-zinc-400 font-semibold px-3 py-3 whitespace-nowrap bg-black">P</th>
                  <th className="text-center text-zinc-400 font-semibold px-3 py-3 whitespace-nowrap bg-black">T</th>
                  <th className="text-center text-zinc-400 font-semibold px-3 py-3 whitespace-nowrap bg-black">%</th>
                </tr>
              </thead>
              <tbody>
                {matrix.students.map((student, idx) => {
                  const presentCount = matrix.sessions.filter(
                    sess => matrix.records[sess.id]?.has(student.usn)
                  ).length
                  const total = matrix.sessions.length
                  const pct = total > 0 ? (presentCount / total) * 100 : 0

                  return (
                    <tr key={student.usn} className="border-b border-zinc-800/50 hover:bg-zinc-800/30 transition-colors">
                      <td className="px-4 py-2.5 text-zinc-500 bg-zinc-900 sticky left-0 z-20">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-indigo-300 text-xs bg-zinc-900 sticky left-[80px] z-20">{student.usn}</td>
                      <td className="px-4 py-2.5 text-white font-medium bg-zinc-900 sticky left-[180px] z-20 truncate max-w-[160px]">{student.name}</td>
                      {matrix.sessions.map(sess => {
                        const present = matrix.records[sess.id]?.has(student.usn)
                        return (
                          <td key={sess.id} className="text-center px-2 py-2.5">
                            {present ? (
                              <span className="text-emerald-400 font-bold">✓</span>
                            ) : (
                              <span className="text-red-400/60 font-bold">✗</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="text-center px-3 py-2.5 font-semibold text-white">{presentCount}</td>
                      <td className="text-center px-3 py-2.5 text-zinc-400">{total}</td>
                      <td className="text-center px-3 py-2.5">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-bold border ${getPercentageBg(pct)} ${getPercentageColor(pct)}`}>
                          {Math.round(pct)}%
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
