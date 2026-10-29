import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { ToastProvider } from './contexts/ToastContext'
import { ConfirmProvider } from './contexts/ConfirmContext'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Teachers from './pages/Teachers'
import Classes from './pages/Classes'
import Subjects from './pages/Subjects'
import Students from './pages/Students'
import Devices from './pages/Devices'
import RfidTags from './pages/RfidTags'
import Sessions from './pages/Sessions'
import AttendanceBook from './pages/AttendanceBook'
import AuditLogs from './pages/AuditLogs'
import StudentDashboard from './pages/StudentDashboard'
import Layout from './components/Layout'
import StudentLayout from './components/StudentLayout'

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
          <Routes>
            <Route path="/" element={<Navigate to={user ? (user.role === 'student' ? '/student' : '/dashboard') : '/login'} replace />} />
            <Route path="/login" element={<Login />} />
            
            {/* Protected routes wrapped in Layout */}
            {user && user.role !== 'student' && (
              <Route element={<Layout />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/teachers" element={<Teachers />} />
                <Route path="/classes" element={<Classes />} />
                <Route path="/subjects" element={<Subjects />} />
                <Route path="/students" element={<Students />} />
                <Route path="/devices" element={<Devices />} />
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
        </ConfirmProvider>
      </ToastProvider>
    </ThemeProvider>
  )
}

export default App
