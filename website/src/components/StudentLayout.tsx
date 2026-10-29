import { Suspense } from 'react'
import { Outlet, Navigate } from 'react-router-dom'
import { Activity, LogOut } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { ThemeToggle } from './ThemeToggle'

export default function StudentLayout() {
  const { user, logout } = useAuth()

  const handleLogout = async () => {
    await logout()
  }

  if (!user || user.role !== 'student') {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="min-h-dvh bg-background flex flex-col relative">
      {/* Top Navigation */}
      <header className="bg-card/80 border-b border-border backdrop-blur-xl sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
              <Activity className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-foreground tracking-tight">Attendance Portal</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-medium text-foreground">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.id} · {user.class_name || 'Unassigned'}</p>
            </div>
            <ThemeToggle />
            <button
              onClick={handleLogout}
              className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-lg transition-colors"
              title="Logout"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-8 max-w-5xl mx-auto w-full">
        <Suspense fallback={
          <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
            <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
            <span className="text-xs font-mono tracking-wider text-muted-foreground uppercase">Loading portal...</span>
          </div>
        }>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
