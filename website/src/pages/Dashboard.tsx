import { 
  Users, Clock, Layers, Smartphone, GraduationCap, 
  BookOpen, Plus, Radio, ArrowRight 
} from 'lucide-react'
import StatCard from '../components/StatCard'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card'
import { useDashboard } from '../hooks/useDashboard'

export default function Dashboard() {
  const {
    user,
    loading,
    stats,
    activeSessions,
    isModalOpen,
    setIsModalOpen,
    sessionDate,
    setSessionDate,
    endSession,
    subjects,
    subBatches,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubBatchId,
    setSelectedSubBatchId,
    modalLoading,
    modalError,
    startSession,
    navigate
  } = useDashboard()

  if (loading) return null

  return (
    <div className="space-y-6 page-enter">
      {/* Header Banner */}
      <div className="bg-card border border-border p-6 rounded-xl shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Academic Dashboard</h1>
            <Badge variant="secondary" size="sm" className="capitalize">{user?.role}</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Welcome back, {user?.name}. Institutional attendance overview and operations.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setIsModalOpen(true)}
          >
            Record Class
          </Button>
          <Button
            variant="outline"
            icon={<BookOpen className="w-4 h-4" />}
            onClick={() => navigate('/attendance-book')}
          >
            Attendance Register
          </Button>
        </div>
      </div>

      {/* Active Live Sessions Banner */}
      {activeSessions.length > 0 && (
        <Card className="border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/10 shadow-xs">
          <CardHeader className="py-3 px-5 border-b border-emerald-500/20 flex flex-row items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
              </span>
              <CardTitle className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                {activeSessions.length} Active Classroom Appliance {activeSessions.length === 1 ? 'Session' : 'Sessions'} in Progress
              </CardTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/sessions')}
              className="text-xs text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
            >
              View Roster <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeSessions.map((sess) => (
                <div 
                  key={sess.id}
                  className="bg-card border border-border/80 rounded-lg p-3 hover:border-emerald-500/40 transition-colors flex items-center justify-between"
                >
                  <div className="min-w-0 pr-3 cursor-pointer" onClick={() => navigate('/sessions')}>
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[11px] font-mono font-bold text-primary px-1.5 py-0.5 rounded bg-primary/10 border border-primary/20">
                        {sess.subjects?.code || 'SUBJ'}
                      </span>
                      {sess.sub_batches?.name && (
                        <Badge variant="secondary" size="sm">
                          {sess.sub_batches.name}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-foreground truncate">{sess.subjects?.name}</p>
                    <p className="text-[11px] text-muted-foreground">{sess.subjects?.classes?.name || 'Class'}</p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="text-right shrink-0">
                      <span className="text-base font-bold text-foreground">
                        {sess.attendance?.[0]?.count || 0}
                      </span>
                      <span className="text-[10px] text-muted-foreground block">marked</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => endSession(sess.id)}
                      className="text-xs h-7 px-2 border-border hover:bg-destructive/10 hover:text-destructive hover:border-destructive/30"
                      title="End this session now"
                    >
                      Close
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* KPI Stats Grid */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 ${user?.role === 'admin' ? 'lg:grid-cols-3 xl:grid-cols-6' : 'lg:grid-cols-3 xl:grid-cols-5'} gap-4`}>
        {user?.role === 'admin' ? (
          <>
            <StatCard 
              icon={Users} 
              label="Faculty" 
              value={stats.teachers} 
              onClick={() => navigate('/teachers')}
            />
            <StatCard 
              icon={Layers} 
              label="Classes &amp; Batches" 
              value={stats.classes} 
              onClick={() => navigate('/classes')}
            />
            <StatCard 
              icon={BookOpen} 
              label="Courses" 
              value={stats.subjects} 
              onClick={() => navigate('/subjects')}
            />
            <StatCard 
              icon={GraduationCap} 
              label="Students" 
              value={stats.students} 
              onClick={() => navigate('/students')}
            />
            <StatCard 
              icon={Smartphone} 
              label="Devices Bound" 
              value={stats.devices} 
              onClick={() => navigate('/devices')}
            />
            <StatCard 
              icon={Clock} 
              label="All Sessions" 
              value={stats.sessions} 
              onClick={() => navigate('/sessions')}
            />
          </>
        ) : (
          <>
            <StatCard 
              icon={BookOpen} 
              label="Course Roster" 
              value="Attendance Book" 
              onClick={() => navigate('/attendance-book')}
            />
            <StatCard 
              icon={Layers} 
              label="Active Courses" 
              value="My Subjects" 
              onClick={() => navigate('/subjects')}
            />
            <StatCard 
              icon={Clock} 
              label="History" 
              value="My Sessions" 
              onClick={() => navigate('/sessions')}
            />
            <StatCard 
              icon={Radio} 
              label="Appliance NFC" 
              value="RFID Tags" 
              onClick={() => navigate('/rfid')}
            />
            <StatCard 
              icon={BookOpen} 
              label="Record Class" 
              value="Log Session" 
              onClick={() => setIsModalOpen(true)}
            />
          </>
        )}
      </div>

      {/* Record Session Modal with Sub-Batch Support */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title="Record Class Session"
        subtitle="Log a completed lecture or practical lab into the Attendance Register"
      >
        <div className="space-y-4">
          {modalError && (
            <div className="bg-destructive/10 border border-destructive/20 text-destructive p-3 rounded-lg text-xs font-medium">
              {modalError}
            </div>
          )}

          {/* Workflow Architecture Notice */}
          <div className="p-3 bg-secondary/50 border border-border rounded-lg text-xs space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                Web Portal: Manual Register Log
              </span>
              <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider bg-card border border-border px-1.5 py-0.5 rounded">
                Portal Mode
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground leading-normal">
              Physical classroom appliances automatically start and collect live attendance when the teacher taps their RFID card. Use this form to record a completed class session into the register.
            </p>
          </div>

          {/* Operation Mode Selector */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Operation Mode
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-secondary rounded-lg border border-border">
              <div
                className="py-2 px-3 text-xs font-semibold rounded-md bg-card text-foreground shadow-xs border border-border text-center"
              >
                Record Class Session
              </div>
              <div
                className="py-2 px-3 text-xs font-semibold rounded-md text-muted-foreground/60 text-center flex items-center justify-center gap-1.5 cursor-not-allowed select-none bg-muted/30"
                title="Field appliances are triggered physically via RFID tap in classrooms. Remote web initiation is currently in development."
              >
                <span>Remote Trigger</span>
                <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                  In Dev
                </span>
              </div>
            </div>
          </div>
          
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Subject / Course *
            </label>
            <select
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value)
                setSelectedSubBatchId('')
              }}
              className="block w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary text-sm"
            >
              <option value="">— Select Academic Course —</option>
              {subjects.map(sub => (
                <option key={sub.id} value={sub.id}>
                  {sub.name} ({sub.classes?.name || 'Class'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Target Sub-Batch (Optional for Labs)
            </label>
            <select
              value={selectedSubBatchId}
              onChange={(e) => setSelectedSubBatchId(e.target.value)}
              className="block w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary text-sm"
            >
              <option value="">— Entire Class (All Students) —</option>
              {(() => {
                const selSub = subjects.find(s => s.id === selectedSubjectId)
                return subBatches
                  .filter(b => b.class_id === selSub?.class_id)
                  .map(b => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))
              })()}
            </select>
            <p className="text-[11px] text-muted-foreground mt-1">
              Select a lab practical group to restrict attendance to enrolled batch members.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
              Session Date &amp; Time (Optional)
            </label>
            <input
              type="datetime-local"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="block w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary focus:border-primary text-sm font-mono"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Defaults to right now if left blank. Used for logging previous lectures or historical registers.
            </p>
          </div>

          <div className="pt-3 flex gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              isLoading={modalLoading}
              disabled={!selectedSubjectId}
              onClick={startSession}
            >
              Record Class Session
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
