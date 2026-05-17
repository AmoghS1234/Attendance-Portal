import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Users, Clock, CheckCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import Navbar from '../components/Navbar'

export default function Dashboard() {
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [classes, setClasses] = useState<any[]>([])
  const [sessions, setSessions] = useState<any[]>([])
  const [selectedSession, setSelectedSession] = useState<any>(null)
  const [attendance, setAttendance] = useState<any[]>([])
  const [loadingAttendance, setLoadingAttendance] = useState(false)

  useEffect(() => {
    checkUser()
  }, [])

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      navigate('/login')
      return
    }

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', user.id)
      .single()

    setUser(profile)

    if (profile?.role === 'admin') {
      navigate('/admin')
      return
    }

    fetchTeacherData()
  }

  const fetchTeacherData = async () => {
    const [classesRes, sessionsRes] = await Promise.all([
      supabase.from('classes').select('*').order('created_at', { ascending: false }),
      supabase.from('sessions').select('*, classes(name)').order('started_at', { ascending: false })
    ])

    if (classesRes.data) setClasses(classesRes.data)
    if (sessionsRes.data) setSessions(sessionsRes.data)
    setLoading(false)
  }

  const viewAttendance = async (session: any) => {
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

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-indigo-500"></div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 font-sans selection:bg-indigo-500/30">
      <Navbar user={user} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-8">
          {/* Stats Cards */}
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-slate-800/50 border border-slate-700 p-6 rounded-2xl">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-500/20 text-indigo-400 rounded-xl">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-slate-400 font-medium">Assigned Classes</p>
                  <p className="text-3xl font-bold text-white mt-1">{classes.length}</p>
                </div>
              </div>
            </div>
            <div className="bg-slate-800/50 border border-slate-700 p-6 rounded-2xl">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-purple-500/20 text-purple-400 rounded-xl">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm text-slate-400 font-medium">Total Sessions</p>
                  <p className="text-3xl font-bold text-white mt-1">{sessions.length}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Session Drill-Down Modal */}
          {selectedSession && (
            <div className="bg-slate-800/50 border border-slate-700 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-white">
                  Attendance for {selectedSession.classes?.name} — {new Date(selectedSession.started_at).toLocaleDateString()}
                </h2>
                <button
                  onClick={() => setSelectedSession(null)}
                  className="text-sm text-slate-400 hover:text-white transition-colors px-3 py-1 rounded-lg hover:bg-slate-700"
                >
                  Close
                </button>
              </div>
              {loadingAttendance ? (
                <div className="flex justify-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-indigo-500"></div>
                </div>
              ) : attendance.length === 0 ? (
                <p className="text-slate-400 text-center py-6">No attendance records found for this session.</p>
              ) : (
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
                    <tr>
                      <th className="px-6 py-3">#</th>
                      <th className="px-6 py-3">USN</th>
                      <th className="px-6 py-3">Name</th>
                      <th className="px-6 py-3">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {attendance.map((a, i) => (
                      <tr key={a.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-3 text-slate-500">{i + 1}</td>
                        <td className="px-6 py-3 font-mono text-indigo-300">{a.usn}</td>
                        <td className="px-6 py-3 text-white">{a.students?.name || '—'}</td>
                        <td className="px-6 py-3">{new Date(a.submitted_at).toLocaleTimeString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* Sessions Table */}
          <div>
            <h2 className="text-xl font-bold text-white mb-4">Recent Sessions</h2>
            <div className="bg-slate-800/50 border border-slate-700 rounded-2xl overflow-hidden">
              {sessions.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  No sessions recorded yet. Scan your tag on the Pi to start a session.
                </div>
              ) : (
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-800 text-xs uppercase text-slate-400 font-semibold border-b border-slate-700">
                    <tr>
                      <th className="px-6 py-4">Class</th>
                      <th className="px-6 py-4">Date</th>
                      <th className="px-6 py-4">Status</th>
                      <th className="px-6 py-4"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((s) => (
                      <tr key={s.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 transition-colors">
                        <td className="px-6 py-4 font-medium text-white">
                          {s.classes?.name || 'Unknown'}
                        </td>
                        <td className="px-6 py-4">
                          {new Date(s.started_at).toLocaleString()}
                        </td>
                        <td className="px-6 py-4">
                          {s.is_active ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-medium border border-amber-500/20">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span>
                              In Progress
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-medium border border-emerald-500/20">
                              <CheckCircle className="w-3.5 h-3.5" />
                              Completed
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <button
                            onClick={() => viewAttendance(s)}
                            className="text-indigo-400 hover:text-indigo-300 text-sm font-medium transition-colors"
                          >
                            View Roster →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
