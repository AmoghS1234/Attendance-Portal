import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../lib/supabase'

type UserRole = 'admin' | 'teacher' | 'student'

interface UserProfile {
  id: string
  name: string
  username?: string
  role: UserRole
  class_name?: string
  class_id?: string
}

interface AuthContextType {
  user: UserProfile | null
  loading: boolean
  loginStaff: (email: string, password: string) => Promise<string | null>
  loginStudent: (usn: string) => Promise<string | null>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)

  const restoreSession = async () => {
    // Check for student session first (localStorage)
    const studentData = localStorage.getItem('student_session')
    if (studentData) {
      try {
        const parsed = JSON.parse(studentData)
        setUser({
          id: parsed.usn,
          name: parsed.name,
          role: 'student',
          class_name: parsed.class_name,
          class_id: parsed.class_id,
        })
        setLoading(false)
        return
      } catch {
        localStorage.removeItem('student_session')
      }
    }

    // Check for staff session (Supabase auth)
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (authUser) {
      const { data: profile } = await supabase
        .from('users')
        .select('*')
        .eq('id', authUser.id)
        .single()

      if (profile) {
        setUser({
          id: profile.id,
          name: profile.name,
          username: profile.username,
          role: profile.role as UserRole,
        })
      }
    }
    setLoading(false)
  }

  useEffect(() => {
    Promise.resolve().then(() => {
      restoreSession()
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        if (localStorage.getItem('student_session')) {
          return // don't override student session
        }
        setUser(null)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const loginStaff = async (email: string, password: string): Promise<string | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return error.message
    if (!data.user) return 'Login failed'

    const { data: profile, error: profileErr } = await supabase
      .from('users')
      .select('*')
      .eq('id', data.user.id)
      .single()

    if (profileErr || !profile) return 'Profile not found. Contact admin.'

    localStorage.removeItem('student_session')
    setUser({
      id: profile.id,
      name: profile.name,
      username: profile.username,
      role: profile.role as UserRole,
    })
    return null
  }

  const loginStudent = async (usn: string): Promise<string | null> => {
    const normalizedUsn = usn.toUpperCase().trim()
    const { data, error } = await supabase.rpc('get_student_by_usn', {
      student_usn: normalizedUsn,
    })

    if (error) return error.message
    if (!data || data.length === 0) return 'USN not found. Please check and try again.'

    // Clear any leftover Supabase staff/admin session so student logout cannot reveal it
    try {
      await supabase.auth.signOut()
    } catch {
      // Ignore signOut errors when switching from an expired/offline staff session
    }

    const student = data[0]
    const session = {
      usn: student.usn,
      name: student.name,
      class_id: student.class_id,
      class_name: student.class_name,
    }
    localStorage.setItem('student_session', JSON.stringify(session))

    setUser({
      id: student.usn,
      name: student.name,
      role: 'student',
      class_name: student.class_name,
      class_id: student.class_id,
    })
    return null
  }

  const logout = async () => {
    localStorage.removeItem('student_session')
    try {
      await supabase.auth.signOut()
    } catch {
      // Ignore signOut errors when no Supabase auth session exists
    }
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, loginStaff, loginStudent, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}
