import { Users, Clock, Layers, Smartphone, AlertCircle, GraduationCap, BookOpen, Tag, Plus, Loader2 } from 'lucide-react'
import StatCard from '../components/StatCard'
import Modal from '../components/Modal'
import { useDashboard } from '../hooks/useDashboard'

export default function Dashboard() {
  const {
    user,
    loading,
    stats,
    isModalOpen,
    setIsModalOpen,
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    modalLoading,
    modalError,
    startSession,
    navigate
  } = useDashboard()

  if (loading) return null

  return (
    <div className="space-y-6 page-enter">
      <div className="bg-card border border-border p-6 rounded-2xl shadow-sm">
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground mt-1">Welcome back, {user?.name}</p>
      </div>

      <div className={`grid grid-cols-1 md:grid-cols-2 ${user?.role === 'admin' ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
        {user?.role === 'admin' && (
          <>
            <StatCard 
              icon={Users} 
              label="Total Teachers" 
              value={stats.teachers} 
              bgClass="bg-primary/10" 
              colorClass="text-primary" 
            />
            <StatCard 
              icon={Smartphone} 
              label="Registered Devices" 
              value={stats.devices} 
              bgClass="bg-amber-500/10" 
              colorClass="text-amber-500" 
            />
            <StatCard 
              icon={GraduationCap} 
              label="Total Students" 
              value={stats.students} 
              bgClass="bg-emerald-500/10" 
              colorClass="text-emerald-500" 
            />
            <StatCard 
              icon={Layers} 
              label="Total Subjects" 
              value={stats.subjects} 
              bgClass="bg-blue-500/10" 
              colorClass="text-blue-500" 
            />
            <StatCard 
              icon={Clock} 
              label="Total Sessions" 
              value={stats.sessions} 
              bgClass="bg-purple-500/10" 
              colorClass="text-purple-500" 
            />
          </>
        )}
        
        {user?.role === 'teacher' && (
          <>
            <StatCard 
              icon={Plus} 
              label="Quick Action" 
              value="New Manual Session" 
              bgClass="bg-primary/10" 
              colorClass="text-primary border-primary/20" 
              onClick={() => setIsModalOpen(true)}
            />
            <StatCard 
              icon={BookOpen} 
              label="View records" 
              value="Attendance Book" 
              bgClass="bg-blue-500/10" 
              colorClass="text-blue-500" 
              onClick={() => navigate('/attendance-book')}
            />
            <StatCard 
              icon={Layers} 
              label="Manage" 
              value="My Subjects" 
              bgClass="bg-primary/10" 
              colorClass="text-primary" 
              onClick={() => navigate('/subjects')}
            />
            <StatCard 
              icon={Tag} 
              label="View" 
              value="RFID Tags" 
              bgClass="bg-amber-500/10" 
              colorClass="text-amber-500" 
              onClick={() => navigate('/rfid')}
            />
            <StatCard 
              icon={Clock} 
              label="Manage" 
              value="My Sessions" 
              bgClass="bg-purple-500/10" 
              colorClass="text-purple-500" 
              onClick={() => navigate('/sessions')}
            />
          </>
        )}
      </div>

      <div className="bg-card border border-border p-6 rounded-2xl shadow-sm hover:border-primary/50 transition-colors">
        <h2 className="text-lg font-bold text-foreground mb-2 flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-primary" />
          System Status
        </h2>
        <p className="text-muted-foreground text-sm">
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
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Select Subject
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => setSelectedSubjectId(e.target.value)}
              className="block w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary sm:text-sm"
            >
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.classes?.name || 'Class'})
                </option>
              ))}
            </select>
          </div>

          <div className="pt-4 flex gap-3">
            <button
              onClick={() => setIsModalOpen(false)}
              className="flex-1 px-4 py-2 bg-secondary hover:bg-secondary/80 text-secondary-foreground text-sm font-medium rounded-lg transition-colors border border-border"
            >
              Cancel
            </button>
            <button
              onClick={startSession}
              disabled={modalLoading || !selectedSubjectId}
              className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-medium rounded-lg transition-all flex justify-center items-center gap-2 disabled:opacity-50 shadow-sm"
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
