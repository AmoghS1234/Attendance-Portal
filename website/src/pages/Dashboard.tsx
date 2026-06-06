import { useEffect, useState } from 'react'
import { Users, Clock, Layers, Smartphone, AlertCircle, GraduationCap, BookOpen, Tag, Plus, Loader2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import StatCard from '../components/StatCard'
import Modal from '../components/Modal'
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

  // Manual Session State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [subjects, setSubjects] = useState<any[]>([])
  const [selectedSubjectId, setSelectedSubjectId] = useState('')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)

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
    } else if (user.role === 'teacher') {
      const { data: subData } = await supabase.from('subjects').select('id, name, classes(name)').eq('teacher_id', user.id)
      if (subData) {
        setSubjects(subData)
        if (subData.length > 0) setSelectedSubjectId(subData[0].id)
      }
    }
    setLoading(false)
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
      setModalLoading(false)
    } else {
      setIsModalOpen(false)
      navigate('/attendance-book')
    }
  }

  if (loading) return null

  return (
    <div className="space-y-6 page-enter">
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
              icon={Plus} 
              label="Quick Action" 
              value="New Manual Session" 
              bgClass="bg-gradient-to-r from-violet-500/20 to-fuchsia-500/20" 
              colorClass="text-fuchsia-400 border-fuchsia-500/50" 
              onClick={() => setIsModalOpen(true)}
            />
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

      {/* Start Session Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Start New Manual Session">
        <div className="space-y-4">
          {modalError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm">
              {modalError}
            </div>
          )}
          
          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-1.5">
              Select Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="block w-full px-3 py-2.5 bg-black/50 border border-white/10 backdrop-blur-xl rounded-lg text-white focus:ring-2 focus:ring-fuchsia-500 focus:border-fuchsia-500 sm:text-sm"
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
              className="flex-1 px-4 py-2 bg-white/5 hover:bg-white/10 text-white text-sm font-medium rounded-lg transition-colors border border-white/5"
            >
              Cancel
            </button>
            <button
              onClick={startSession}
              disabled={modalLoading || !selectedSubjectId}
              className="flex-1 px-4 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white text-sm font-medium rounded-lg transition-all flex justify-center items-center gap-2 disabled:opacity-50"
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

