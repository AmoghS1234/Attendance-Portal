import { useEffect, useState } from 'react'
import { Calendar, CheckCircle, XCircle, BookOpen, Clock, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import Modal from '../components/Modal'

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

interface SubjectDetail {
  session_id: string
  session_date: string
  was_present: boolean
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState<SubjectStats[]>([])
  const [activity, setActivity] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  const [selectedSubject, setSelectedSubject] = useState<SubjectStats | null>(null)
  const [subjectDetails, setSubjectDetails] = useState<SubjectDetail[]>([])
  const [detailsLoading, setDetailsLoading] = useState(false)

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

  const handleSubjectClick = async (subject: SubjectStats) => {
    setSelectedSubject(subject)
    setDetailsLoading(true)
    
    const { data } = await supabase.rpc('get_student_subject_details', {
      student_usn: user!.id,
      subject_uuid: subject.subject_id
    })
    
    if (data) setSubjectDetails(data)
    setDetailsLoading(false)
  }

  const getPercentageColor = (pct: number, total: number) => {
    if (total === 0) return 'text-muted-foreground'
    if (pct >= 75) return 'text-emerald-400'
    if (pct >= 60) return 'text-amber-400'
    return 'text-red-400'
  }

  const getPercentageBg = (pct: number, total: number) => {
    if (total === 0) return 'bg-muted'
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

  return (
    <>
      <div className="space-y-8 page-enter">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-foreground tracking-tight">
          Welcome back, {user?.name?.split(' ')[0]}
        </h1>
        <p className="text-muted-foreground mt-2 text-lg">
          Here is your subject breakdown and recent class activity.
        </p>
      </div>

      {/* Per-Subject Grid */}
      <div>
        <h2 className="text-xl font-bold text-foreground mb-6 flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-primary" />
          Subject Breakdown
        </h2>
        
        {stats.length === 0 ? (
          <div className="bg-card border border-border backdrop-blur-md rounded-2xl p-12 text-center shadow-sm">
            <BookOpen className="w-10 h-10 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground font-medium">No subjects assigned yet.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.map((stat) => (
              <div 
                key={stat.subject_id} 
                onClick={() => handleSubjectClick(stat)}
                className="bg-card border border-border backdrop-blur-md rounded-2xl p-6 hover:border-primary/50 transition-colors cursor-pointer group shadow-sm"
              >
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <span className="text-xs font-bold tracking-wider text-primary uppercase bg-primary/10 px-2 py-1 rounded border border-primary/20">
                      {stat.subject_code}
                    </span>
                    <h3 className="text-foreground font-semibold mt-3 line-clamp-1" title={stat.subject_name}>
                      {stat.subject_name}
                    </h3>
                  </div>
                  <span className={`text-xl font-bold ${getPercentageColor(stat.percentage, stat.total_sessions)}`}>
                    {stat.total_sessions === 0 ? 'N/A' : `${Math.round(stat.percentage)}%`}
                  </span>
                </div>
                
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden mb-3">
                  <div 
                    className={`h-full rounded-full ${getPercentageBg(stat.percentage, stat.total_sessions)} transition-all duration-1000 ease-out`}
                    style={{ width: `${stat.total_sessions === 0 ? 0 : Math.max(5, stat.percentage)}%` }}
                  />
                </div>
                
                <div className="flex justify-between items-center text-sm text-muted-foreground">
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
        <h2 className="text-xl font-bold text-foreground mb-6 flex items-center gap-2">
          <Clock className="w-5 h-5 text-primary" />
          Recent Classes
        </h2>
        
        {activity.length === 0 ? (
          <div className="bg-card border border-border backdrop-blur-md rounded-2xl p-8 text-center shadow-sm">
            <p className="text-muted-foreground">No recent classes recorded.</p>
          </div>
        ) : (
          <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden shadow-sm">
            <div className="divide-y divide-border">
              {activity.map((act) => (
                <div key={act.session_id} className="p-4 sm:px-6 flex items-center justify-between hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-4">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${act.was_present ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                      {act.was_present ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
                    </div>
                    <div>
                      <p className="text-foreground font-medium">{act.subject_name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs font-mono text-primary">{act.subject_code}</span>
                        <span className="text-muted-foreground text-xs flex items-center gap-1">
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
      
      <Modal
        isOpen={!!selectedSubject}
        onClose={() => setSelectedSubject(null)}
        title={
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" /> 
            {selectedSubject?.subject_name}
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex justify-between items-center mb-6 bg-secondary/50 border border-border rounded-lg p-4">
            <div>
              <p className="text-sm text-muted-foreground">Total Classes</p>
              <p className="text-xl font-bold text-foreground">{selectedSubject?.total_sessions}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Attended</p>
              <p className="text-xl font-bold text-foreground">{selectedSubject?.sessions_present}</p>
            </div>
            <div className="text-right">
              <p className="text-sm text-muted-foreground">Attendance</p>
              <p className={`text-xl font-bold ${getPercentageColor(selectedSubject?.percentage || 0, selectedSubject?.total_sessions || 0)}`}>
                {selectedSubject?.total_sessions === 0 ? 'N/A' : `${Math.round(selectedSubject?.percentage || 0)}%`}
              </p>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-2">Class History</h3>
          
          {detailsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
            </div>
          ) : subjectDetails.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">No classes recorded yet.</p>
          ) : (
            <div className="max-h-[40vh] overflow-y-auto pr-2 space-y-2">
              {subjectDetails.map((detail) => (
                <div key={detail.session_id} className="flex items-center justify-between p-3 bg-card border border-border rounded-lg shadow-sm">
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <div>
                      <p className="text-foreground text-sm font-medium">
                        {new Date(detail.session_date).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })}
                      </p>
                      <p className="text-muted-foreground text-xs mt-0.5">
                        {new Date(detail.session_date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <div>
                    {detail.was_present ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 text-xs font-semibold border border-emerald-500/20">
                        <CheckCircle className="w-3 h-3" /> Present
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-500/10 text-red-400 text-xs font-semibold border border-red-500/20">
                        <XCircle className="w-3 h-3" /> Absent
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
