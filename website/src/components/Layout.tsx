import { useState } from 'react'
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom'
import { 
  Activity, Users, GraduationCap, Layers, Smartphone, 
  Tag, LogOut, Menu, X, LayoutDashboard, Clock, BookOpen, ShieldCheck 
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { ThemeToggle } from './ThemeToggle'

export default function Layout() {
  const { user, logout } = useAuth()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const adminLinks = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/attendance-book', label: 'Attendance Book', icon: BookOpen },
    { path: '/teachers', label: 'Faculty & Staff', icon: Users },
    { path: '/classes', label: 'Classes & Batches', icon: Layers },
    { path: '/subjects', label: 'Course Catalog', icon: BookOpen },
    { path: '/students', label: 'Student Directory', icon: GraduationCap },
    { path: '/sessions', label: 'Live Sessions', icon: Clock },
    { path: '/devices', label: 'Registered Devices', icon: Smartphone },
    { path: '/rfid', label: 'RFID Cards', icon: Tag },
    { path: '/audit-logs', label: 'Audit Trail', icon: ShieldCheck },
  ]

  const teacherLinks = [
    { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { path: '/attendance-book', label: 'Attendance Register', icon: BookOpen },
    { path: '/subjects', label: 'My Courses', icon: BookOpen },
    { path: '/sessions', label: 'My Sessions', icon: Clock },
    { path: '/rfid', label: 'My RFID Cards', icon: Tag },
    { path: '/audit-logs', label: 'My Audit Trail', icon: ShieldCheck },
  ]

  const links = user?.role === 'admin' ? adminLinks : teacherLinks

  if (!user) return <div className="min-h-dvh flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div></div>

  return (
    <div className="min-h-dvh flex flex-col md:flex-row relative">
      
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-card/80 backdrop-blur-xl border-b border-border sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <Activity className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-bold text-foreground">Attendance Portal</span>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="text-muted-foreground p-2 hover:bg-muted rounded-lg transition-colors">
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform duration-300 ease-in-out md:translate-x-0 md:sticky md:top-0 h-dvh flex flex-col shadow-xs

        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-5 border-b border-border hidden md:flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center shrink-0 shadow-xs">
              <Activity className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <span className="font-bold text-base text-foreground tracking-tight block leading-tight">Attendance</span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground">Portal Suite</span>
            </div>
          </div>
          <ThemeToggle />
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto mt-6 md:mt-0">
          {links.map((link) => {
            const isActive = location.pathname === link.path
            return (
              <Link
                key={link.path}
                to={link.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive 
                    ? 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90' 
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                <link.icon className={`w-5 h-5 transition-colors ${isActive ? 'text-primary-foreground' : 'text-muted-foreground'}`} />
                {link.label}
              </Link>
            )
          })}
        </nav>

        <div className="p-3 border-t border-border mt-auto bg-card">
          <div className="flex items-center justify-between p-2 rounded-lg bg-secondary/40 border border-border/50">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center shrink-0 border border-primary/20">
                {user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{user.name}</p>
                <p className="text-[11px] text-muted-foreground capitalize">{user.role}</p>
              </div>
            </div>
            <button 
              onClick={handleLogout}
              className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors shrink-0"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Overlay for Mobile */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-background/80 z-40 md:hidden backdrop-blur-sm"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-dvh overflow-y-auto">
        <div className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </div>
      </main>

    </div>
  )
}
