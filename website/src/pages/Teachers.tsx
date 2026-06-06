import { useEffect, useState } from 'react'
import { Plus, Trash2, Search, UserPlus, Loader2 } from 'lucide-react'
import { supabase, signupClient } from '../lib/supabase'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'

export default function Teachers() {
  const [loading, setLoading] = useState(true)
  const [teachers, setTeachers] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newTeacher, setNewTeacher] = useState({ email: '', password: '', name: '', username: '' })

  useEffect(() => {
    fetchTeachers()
  }, [])

  const fetchTeachers = async () => {
    const { data } = await supabase
      .from('users')
      .select('*')
      .eq('role', 'teacher')
      .order('created_at', { ascending: false })
    if (data) setTeachers(data)
    setLoading(false)
  }

  const createTeacher = async () => {
    setModalLoading(true)
    setModalError(null)

    // 1. Create auth user
    const { data: authData, error: authErr } = await signupClient.auth.signUp({
      email: newTeacher.email,
      password: newTeacher.password,
    })

    if (authErr || !authData.user) {
      setModalError(authErr?.message || 'Failed to create auth user')
      setModalLoading(false)
      return
    }

    const { error: insertErr } = await supabase.from('users').insert({
      id: authData.user.id,
      name: newTeacher.name,
      username: newTeacher.username,
      role: 'teacher'
    })

    if (insertErr) {
      // Fallback: cleanup the orphaned auth user
      await supabase.rpc('cleanup_orphaned_auth_user', { target_uid: authData.user.id })
      setModalError(insertErr.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewTeacher({ email: '', password: '', name: '', username: '' })
    setModalLoading(false)
    fetchTeachers()
  }

  const deleteTeacher = async (id: string) => {
    if (!confirm(`Are you sure you want to permanently delete this teacher?`)) return
    // Note: Due to foreign keys, you may need to reassign classes/rfid tags first.
    const { error } = await supabase.from('users').delete().eq('id', id)
    if (error) alert(error.message)
    else fetchTeachers()
  }

  const filteredTeachers = teachers.filter(t => 
    t.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.username.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const columns: Column<any>[] = [
    { header: 'Name', accessor: (t) => <span className="font-medium text-foreground">{t.name}</span> },
    { header: 'Username', accessor: (t) => <span className="font-mono text-indigo-300">{t.username}</span> },
    { header: 'Created', accessor: (t) => <span className="text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</span> },
    { 
      header: '', 
      accessor: (t) => (
        <button onClick={() => deleteTeacher(t.id)} className="text-muted-foreground hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 float-right">
          <Trash2 className="w-4 h-4" />
        </button>
      ) 
    }
  ]

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
    </div>
  )

  return (
    <div className="space-y-6 page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Teachers</h1>
          <p className="text-muted-foreground mt-1">Manage teaching staff accounts</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setModalError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-foreground text-sm font-semibold rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Teacher
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search teachers..."
          className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
        <DataTable data={filteredTeachers} columns={columns} keyExtractor={(t) => t.id} emptyMessage="No teachers found" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><UserPlus className="w-5 h-5 text-primary" /> Create Teacher</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Full Name</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="Dr. Jane Doe" value={newTeacher.name} onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Username</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="jane.doe" value={newTeacher.username} onChange={(e) => setNewTeacher({ ...newTeacher, username: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Email (for login)</label>
            <input type="email" className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="jane@college.edu" value={newTeacher.email} onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Password</label>
            <input type="password" className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="••••••••" value={newTeacher.password} onChange={(e) => setNewTeacher({ ...newTeacher, password: e.target.value })} />
          </div>
          <button onClick={createTeacher} disabled={modalLoading || !newTeacher.name || !newTeacher.email || !newTeacher.password}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-foreground font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Creating...' : 'Create Teacher'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
