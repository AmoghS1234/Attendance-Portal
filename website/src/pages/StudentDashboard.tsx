import { useEffect, useState } from 'react'
import { Calendar, CheckCircle, XCircle, Award, BookOpen, Clock, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

interface SubjectStats {
  subject_id: string
  subject_name: string
  subject_code: string
  total_sessions: number
  sessions_present: number
  percentage: number
}

interface RecentActivity {
  session_id: string
  subject_name: string
  subject_code: string
  session_date: string
  was_present: boolean
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<SubjectStats[]>([])
  const [activity, setActivity] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user?.id) fetchData()
  }, [user])

  const fetchData = async () => {
    if (!user) return

    // Note: These use our custom SECURITY DEFINER functions, so they work securely
    const [statsRes, activityRes] = await Promise.all([
      supabase.rpc('get_student_attendance', { student_usn: user.id }),
      supabase.rpc('get_student_recent_activity', { student_usn: user.id, max_results: 10 })
    ])

    if (statsRes.data) {
      const processedStats = statsRes.data.map((s: any) => ({
        ...s,
        percentage: s.total_sessions > 0 ? (s.sessions_present / s.total_sessions) * 100 : 0
      }))
      setStats(processedStats)
    }

    if (activityRes.data) {
      setActivity(activityRes.data)
    }

    setLoading(false)
  }

  const getPercentageColor = (pct: number) => {
    if (pct >= 75) return 'text-emerald-400'
    if (pct >= 60) return 'text-amber-400'
    return 'text-red-400'
  }

  const getPercentageBg = (pct: number) => {
    if (pct >= 75) return 'bg-emerald-500'
    if (pct >= 60) return 'bg-amber-500'
    return 'bg-red-500'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <Loader2 className="w-10 h-10 animate-spin text-indigo-500" />
      </div>
    )
  }

  const totalPossible = stats.reduce((acc, curr) => acc + curr.total_sessions, 0)
  const totalAttended = stats.reduce((acc, curr) => acc + curr.sessions_present, 0)
  const overallPercentage = totalPossible > 0 ? (totalAttended / totalPossible) * 100 : 0

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Welcome & Overall Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-gradient-to-br from-indigo-900/50 to-zinc-900 border border-indigo-500/20 rounded-3xl p-8 relative overflow-hidden">
          <div className="absolute -top-24 -right-24 w-48 h-48 bg-indigo-500/20 rounded-full blur-3xl" />
          <div className="relative z-10">
            <h1 className="text-3xl font-bold text-white tracking-tight">
              Welcome back, {user?.name?.split(' ')[0]}
            </h1>
            <p className="text-indigo-200 mt-2 text-lg">
              Here is your attendance overview for the semester.
            </p>
            
            <div className="mt-8 flex gap-8">
              <div>
                <p className="text-zinc-400 text-sm font-medium mb-1">Total Classes</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold text-white">{totalAttended}</span>
                  <span className="text-zinc-500">/ {totalPossible}</span>
                </div>
              </div>
              <div>
                <p className="text-zinc-400 text-sm font-medium mb-1">Overall Status</p>
                <div className="flex items-center gap-2">
                  {overallPercentage >= 75 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-sm font-semibold">
                      <CheckCircle className="w-4 h-4" /> On Track
                    </span>
                  ) : overallPercentage >= 60 ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-sm font-semibold">
                      Needs Attention
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 text-red-400 border border-red-500/20 text-sm font-semibold">
                      <XCircle className="w-4 h-4" /> Critical
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-3xl p-8 flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className="absolute top-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500 to-transparent opacity-50" />
          <Award className={`w-12 h-12 mb-4 ${getPercentageColor(overallPercentage)}`} />
          <p className="text-zinc-400 text-sm font-medium">Overall Attendance</p>
          <p className={`text-5xl font-bold mt-2 ${getPercentageColor(overallPercentage)}`}>
            {Math.round(overallPercentage)}%
          </p>
          <p className="text-xs text-zinc-500 mt-3">Target: 75%</p>
        </div>
      </div>

      {/* Per-Subject Grid */}
      <div>
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-400" />
          Subject Breakdown
        </h2>
        
        {stats.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-2xl p-12 text-center">
            <BookOpen className="w-10 h-10 text-zinc-700 mx-auto mb-4" />
            <p className="text-zinc-400 font-medium">No subjects assigned yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.map((stat) => (
              <div key={stat.subject_id} className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-2xl p-6 hover:border-zinc-700 transition-colors">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-indigo-400 uppercase bg-indigo-500/10 px-2 py-1 rounded border border-indigo-500/20">
                      {stat.subject_code}
                    </span>
                    <h3 className="text-white font-semibold mt-3 line-clamp-1" title={stat.subject_name}>
                      {stat.subject_name}
                    </h3>
                  </div>
                  <span className={`text-xl font-bold ${getPercentageColor(stat.percentage)}`}>
                    {Math.round(stat.percentage)}%
                  </span>
                </div>
                
                <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden mb-3">
                  <div 
                    className={`h-full rounded-full ${getPercentageBg(stat.percentage)} transition-all duration-1000 ease-out`}
                    style={{ width: `${Math.max(5, stat.percentage)}%` }}
                  />
                </div>
                
                <div className="flex justify-between items-center text-sm text-zinc-400">
                  <span>{stat.sessions_present} attended</span>
                  <span>{stat.total_sessions} total</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Activity */}
      <div>
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <Clock className="w-5 h-5 text-indigo-400" />
          Recent Classes
        </h2>
        
        {activity.length === 0 ? (
          <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-2xl p-8 text-center">
            <p className="text-zinc-400">No recent classes recorded.</p>
          </div>
        ) : (
          <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md rounded-2xl overflow-hidden">
            <div className="divide-y divide-zinc-800/50">
              {activity.map((act) => (
                <div key={act.session_id} className="p-4 sm:px-6 flex items-center justify-between hover:bg-zinc-800/30 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${act.was_present ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                      {act.was_present ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="text-white font-medium">{act.subject_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs font-mono text-indigo-300">{act.subject_code}</span>
                        <span className="text-zinc-500 text-xs flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {new Date(act.session_date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div>
                    {act.was_present ? (
                      <span className="text-emerald-400 text-sm font-semibold">Present</span>
                    ) : (
                      <span className="text-red-400 text-sm font-semibold">Absent</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
