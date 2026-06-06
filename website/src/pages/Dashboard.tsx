import { useEffect, useState } from 'react'
import { Users, Clock, Layers, Smartphone, AlertCircle, GraduationCap, BookOpen, Tag } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import StatCard from '../components/StatCard'
import { useAuth } from '../contexts/AuthContext'

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(true)
  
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
    if (!user) return

    if (user.role === 'admin') {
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
    }
    setLoading(false)
  }

  if (loading) return null

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="bg-gradient-to-r from-indigo-900/40 to-zinc-900 border border-indigo-500/10 p-6 rounded-2xl">
        <h1 className="text-2xl font-bold text-white tracking-tight">Dashboard</h1>
        <p className="text-indigo-200 mt-1">Welcome back, {user?.name}</p>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-2 ${user?.role === 'admin' ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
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
              icon={Smartphone} 
              label="Registered Devices" 
              value={stats.devices} 
              bgClass="bg-amber-500/20" 
              colorClass="text-amber-400" 
            />
            <StatCard 
              icon={GraduationCap} 
              label="Total Students" 
              value={stats.students} 
              bgClass="bg-emerald-500/20" 
              colorClass="text-emerald-400" 
            />
            <StatCard 
              icon={Layers} 
              label="Total Subjects"
              value={stats.subjects} 
              bgClass="bg-blue-500/20" 
              colorClass="text-blue-400" 
            />
            <StatCard 
              icon={Clock} 
              label="Total Sessions" 
              value={stats.sessions} 
              bgClass="bg-purple-500/20" 
              colorClass="text-purple-400" 
            />
          </>
        )}
        
        {user?.role === 'teacher' && (
          <>
            <StatCard 
              icon={BookOpen} 
              label="View records" 
              value="Attendance Book" 
              bgClass="bg-blue-500/20" 
              colorClass="text-blue-400" 
              onClick={() => navigate('/attendance-book')}
            />
            <StatCard 
              icon={Layers} 
              label="Manage" 
              value="My Subjects" 
              bgClass="bg-indigo-500/20" 
              colorClass="text-indigo-400" 
              onClick={() => navigate('/subjects')}
            />
            <StatCard 
              icon={Tag} 
              label="View" 
              value="RFID Tags" 
              bgClass="bg-amber-500/20" 
              colorClass="text-amber-400" 
              onClick={() => navigate('/rfid')}
            />
            <StatCard 
              icon={Clock} 
              label="Manage" 
              value="My Sessions" 
              bgClass="bg-purple-500/20" 
              colorClass="text-purple-400" 
              onClick={() => navigate('/sessions')}
            />
          </>
        )}
      </div>

      <div className="bg-zinc-900 border border-zinc-800/50 backdrop-blur-md p-6 rounded-2xl hover:border-zinc-700 transition-colors">
        <h2 className="text-lg font-bold text-white mb-2 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-indigo-400" />
          System Status
        </h2>
        <p className="text-zinc-400 text-sm">
          The Attendance Portal backend is fully operational. All data is automatically synchronized with connected Raspberry Pi appliances.
        </p>
      </div>
    </div>
  )
}

