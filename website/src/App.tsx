import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider } from './contexts/ToastContext'
import { ConfirmProvider } from './contexts/ConfirmContext'
import Layout from './components/Layout'
import StudentLayout from './components/StudentLayout'

// Lazy-loaded route pages for code splitting & minimal initial bundle footprint
const Login = lazy(() => import('./pages/Login'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Teachers = lazy(() => import('./pages/Teachers'))
const Classes = lazy(() => import('./pages/Classes'))
const Subjects = lazy(() => import('./pages/Subjects'))
const Students = lazy(() => import('./pages/Students'))
const Devices = lazy(() => import('./pages/Devices'))
const RfidTags = lazy(() => import('./pages/RfidTags'))
const Sessions = lazy(() => import('./pages/Sessions'))
const AttendanceBook = lazy(() => import('./pages/AttendanceBook'))
const AuditLogs = lazy(() => import('./pages/AuditLogs'))
const StudentDashboard = lazy(() => import('./pages/StudentDashboard'))

function PageFallback() {
  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center space-y-3">
      <div className="w-8 h-8 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
      <span className="text-xs font-mono tracking-wider text-muted-foreground uppercase">Loading module...</span>
    </div>
  )
}

function App() {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <ThemeProvider>
      <ToastProvider>
        <ConfirmProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Navigate to={user ? (user.role === 'student' ? '/student' : '/dashboard') : '/login'} replace />} />
              <Route path="/login" element={<Login />} />
              
              {/* Protected routes wrapped in Layout */}
              {user && user.role !== 'student' && (
                <Route element={<Layout />}>
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/teachers" element={user.role === 'admin' ? <Teachers /> : <Navigate to="/dashboard" replace />} />
                  <Route path="/classes" element={user.role === 'admin' ? <Classes /> : <Navigate to="/dashboard" replace />} />
                  <Route path="/subjects" element={<Subjects />} />
                  <Route path="/students" element={user.role === 'admin' ? <Students /> : <Navigate to="/dashboard" replace />} />
                  <Route path="/devices" element={user.role === 'admin' ? <Devices /> : <Navigate to="/dashboard" replace />} />
                  <Route path="/rfid" element={<RfidTags />} />
                  <Route path="/sessions" element={<Sessions />} />
                  <Route path="/attendance-book" element={<AttendanceBook />} />
                  <Route path="/audit-logs" element={<AuditLogs />} />
                </Route>
              )}

              {/* Student Protected Routes */}
              {user && user.role === 'student' && (
                <Route element={<StudentLayout />}>
                  <Route path="/student" element={<StudentDashboard />} />
                </Route>
              )}
              
              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
