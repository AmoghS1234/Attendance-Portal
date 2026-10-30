import { useState, Suspense } from 'react'
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom'
import { 
  Activity, Users, GraduationCap, Layers, Smartphone, 
  Tag, LogOut, Menu, X, LayoutDashboard, Clock, BookOpen, ShieldCheck 
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { ThemeToggle } from './ThemeToggle'

interface NavSection {
  title: string
  links: { path: string; label: string; icon: React.ElementType }[]
}

export default function Layout() {
  const { user, logout } = useAuth()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const adminSections: NavSection[] = [
    {
      title: 'Academics & Records',
      links: [
        { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/attendance-book', label: 'Attendance Book', icon: BookOpen },
        { path: '/subjects', label: 'Course Catalog', icon: BookOpen },
        { path: '/classes', label: 'Classes & Batches', icon: Layers },
        { path: '/students', label: 'Student Directory', icon: GraduationCap },
      ]
    },
    {
      title: 'Field & Appliances',
      links: [
        { path: '/sessions', label: 'Class Sessions', icon: Clock },
        { path: '/devices', label: 'Registered Devices', icon: Smartphone },
        { path: '/rfid', label: 'RFID Cards', icon: Tag },
      ]
    },
    {
      title: 'Governance',
      links: [
        { path: '/teachers', label: 'Faculty & Staff', icon: Users },
        { path: '/audit-logs', label: 'Audit Trail', icon: ShieldCheck },
      ]
    }
  ]

  const teacherSections: NavSection[] = [
    {
      title: 'My Workspace',
      links: [
        { path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
        { path: '/attendance-book', label: 'Attendance Register', icon: BookOpen },
      ]
    },
    {
      title: 'Courses & Sessions',
      links: [
        { path: '/subjects', label: 'My Courses', icon: BookOpen },
        { path: '/sessions', label: 'My Sessions', icon: Clock },
        { path: '/rfid', label: 'My RFID Cards', icon: Tag },
      ]
    },
    {
      title: 'Compliance',
      links: [
        { path: '/audit-logs', label: 'My Audit Trail', icon: ShieldCheck },
      ]
    }
  ]

  const sections = user?.role === 'admin' ? adminSections : teacherSections
  const allLinks = sections.flatMap(s => s.links)

  if (!user) return <div className="min-h-dvh flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div></div>

  return (
    <div className="min-h-dvh flex flex-col md:flex-row relative print:block print:min-h-0 print:h-auto">
      
      {/* Mobile Header */}
      <div className="md:hidden flex items-center justify-between p-4 bg-card/80 backdrop-blur-xl border-b border-border sticky top-0 z-30 print:hidden">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-foreground text-background flex items-center justify-center shadow-xs">
            <Activity className="w-4 h-4" />
          </div>
          <span className="font-bold text-foreground text-sm tracking-tight">Attendance Portal</span>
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
        fixed inset-y-0 left-0 z-50 w-64 bg-card border-r border-border transform transition-transform duration-300 ease-in-out md:translate-x-0 md:sticky md:top-0 h-dvh flex flex-col shadow-xs print:hidden

        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="p-5 border-b border-border hidden md:flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-foreground text-background flex items-center justify-center shrink-0 shadow-xs font-mono font-bold text-xs">
              AS
            </div>
            <div>
              <span className="font-bold text-sm text-foreground tracking-tight block leading-tight">Attendance Portal</span>
              <span className="text-[10px] uppercase font-semibold tracking-wider text-muted-foreground">Institutional Suite</span>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto mt-6 md:mt-0">
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              <p className="px-3 text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground mb-1.5">
                {section.title}
              </p>
              {section.links.map((link) => {
                const isActive = location.pathname === link.path
                return (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-semibold transition-all duration-150 ${
                      isActive 
                        ? 'bg-primary text-primary-foreground font-bold shadow-xs' 
                        : 'text-foreground/75 dark:text-foreground/80 hover:bg-secondary hover:text-foreground'
                    }`}
                  >
                    <link.icon className="w-4 h-4 shrink-0" />
                    <span>{link.label}</span>
                  </Link>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-border mt-auto bg-card">
          <div className="flex items-center justify-between p-2 rounded-lg bg-secondary/50 border border-border">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-full bg-primary text-primary-foreground font-bold text-xs flex items-center justify-center shrink-0">
                {user.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-foreground truncate">{user.name}</p>
                <p className="text-xs text-muted-foreground font-medium capitalize">{user.role}</p>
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
          className="fixed inset-0 bg-background/80 z-40 md:hidden backdrop-blur-sm print:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-dvh overflow-y-auto bg-background print:block print:h-auto print:overflow-visible print:bg-white print:p-0">
        {/* Institutional Top Bar (Desktop) */}
        <header className="hidden md:flex items-center justify-between px-8 py-3 border-b border-border bg-card/60 backdrop-blur-md sticky top-0 z-20 print:hidden">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-muted-foreground">College Portal</span>
            <span className="text-muted-foreground/40">/</span>
            <span className="font-semibold text-foreground">
              {allLinks.find(l => l.path === location.pathname)?.label || 'Dashboard'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Appliance Sync Online</span>
            </div>
            <div className="h-4 w-px bg-border" />
            <ThemeToggle />
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-8 max-w-7xl mx-auto w-full print:p-0 print:max-w-none print:w-full print:m-0">
          <Suspense fallback={
            <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
              <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
              <span className="text-xs font-mono tracking-wider text-muted-foreground uppercase">Loading view...</span>
            </div>
          }>
            <Outlet />
          </Suspense>
        </div>
      </main>

    </div>
  )
}
