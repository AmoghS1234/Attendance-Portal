import { useEffect, useState } from 'react'
import { Users, Clock, Layers, Smartphone, AlertCircle } from 'lucide-react'
import { supabase } from '../lib/supabase'
import StatCard from '../components/StatCard'

export default function Dashboard() {
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  
  // Stats
  const [stats, setStats] = useState({
    teachers: 0,
    classes: 0,
    subjects: 0,
    students: 0,
    devices: 0,
    sessions: 0
  })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (!authUser) return

    const { data: profile } = await supabase
      .from('users')
      .select('*')
      .eq('id', authUser.id)
      .single()

    setUser(profile)

    if (profile.role === 'admin') {
      const [t, c, sub, s, d, sess] = await Promise.all([
        supabase.from('users').select('id', { count: 'exact', head: true }).eq('role', 'teacher'),
        supabase.from('classes').select('id', { count: 'exact', head: true }),
        supabase.from('subjects').select('id', { count: 'exact', head: true }),
        supabase.from('students').select('usn', { count: 'exact', head: true }),
        supabase.from('device_registry').select('usn', { count: 'exact', head: true }),
        supabase.from('sessions').select('id', { count: 'exact', head: true })
      ])
      setStats({
        teachers: t.count || 0,
        classes: c.count || 0,
        subjects: sub.count || 0,
        students: s.count || 0,
        devices: d.count || 0,
        sessions: sess.count || 0
      })
    } else {
      const [sub, sess] = await Promise.all([
        supabase.from('subjects').select('id', { count: 'exact', head: true }).eq('teacher_id', profile.id),
        supabase.from('sessions').select('id', { count: 'exact', head: true }) // RLS limits this to teacher's sessions
      ])
      setStats({
        ...stats,
        subjects: sub.count || 0,
        sessions: sess.count || 0
      })
    }
    setLoading(false)
  }

  if (loading) return null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard</h1>
        <p className="text-slate-400 mt-1">Welcome back, {user?.name}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {user?.role === 'admin' && (
          <>
            <StatCard 
              icon={Users} 
              label="Total Teachers" 
              value={stats.teachers} 
              bgClass="bg-indigo-500/20" 
              colorClass="text-indigo-400" 
            />
            <StatCard 
              icon={GraduationCap} 
              label="Total Students" 
              value={stats.students} 
              bgClass="bg-emerald-500/20" 
              colorClass="text-emerald-400" 
            />
            <StatCard 
              icon={Smartphone} 
              label="Registered Devices" 
              value={stats.devices} 
              bgClass="bg-amber-500/20" 
              colorClass="text-amber-400" 
            />
          </>
        )}
        <StatCard 
          icon={Layers} 
          label={user?.role === 'admin' ? "Total Subjects" : "My Subjects"}
          value={stats.subjects} 
          bgClass="bg-blue-500/20" 
          colorClass="text-blue-400" 
        />
        <StatCard 
          icon={Clock} 
          label={user?.role === 'admin' ? "Total Sessions" : "My Sessions"} 
          value={stats.sessions} 
          bgClass="bg-purple-500/20" 
          colorClass="text-purple-400" 
        />
      </div>

      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl">
        <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-slate-400" />
          System Status
        </h2>
        <p className="text-slate-400 text-sm">
          The ApplianceCloud backend is fully operational. All data is automatically synchronized with connected Raspberry Pi appliances.
        </p>
      </div>
    </div>
  )
}

// Ensure GraduationCap is available (was imported above or locally defined)
import { GraduationCap } from 'lucide-react'
