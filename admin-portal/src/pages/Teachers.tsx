import { useEffect, useState } from 'react'
import { Plus, Trash2, Search, UserPlus } from 'lucide-react'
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
  const [newTeacher, setNewTeacher] = useState({ email: '', password: '', name: '', username: '', offline_pin: '' })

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

    // 2. Insert into public.users table
    const { error: insertErr } = await supabase.from('users').insert({
      id: authData.user.id,
      name: newTeacher.name,
      username: newTeacher.username,
      role: 'teacher',
      offline_pin: newTeacher.offline_pin || null,
    })

    if (insertErr) {
      setModalError(insertErr.message)
      setModalLoading(false)
      return
    }

    setShowModal(false)
    setNewTeacher({ email: '', password: '', name: '', username: '', offline_pin: '' })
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
    { header: 'Name', accessor: (t) => <span className="font-medium text-white">{t.name}</span> },
    { header: 'Username', accessor: (t) => <span className="font-mono text-indigo-300">{t.username}</span> },
    { header: 'Offline PIN', accessor: (t) => <span className="font-mono text-slate-400">{t.offline_pin || '—'}</span> },
    { header: 'Created', accessor: (t) => <span className="text-slate-400">{new Date(t.created_at).toLocaleDateString()}</span> },
    { 
      header: '', 
      accessor: (t) => (
        <button onClick={() => deleteTeacher(t.id)} className="text-slate-500 hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 float-right">
          <Trash2 className="w-4 h-4" />
        </button>
      ) 
    }
  ]

  if (loading) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Teachers</h1>
          <p className="text-slate-400 mt-1">Manage teaching staff and their offline PINs</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setModalError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Teacher
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search teachers..."
          className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-slate-200 placeholder-slate-500 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-colors"
        />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <DataTable data={filteredTeachers} columns={columns} keyExtractor={(t) => t.id} emptyMessage="No teachers found" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><UserPlus className="w-5 h-5 text-indigo-400" /> Create Teacher</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Full Name</label>
            <input className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="Dr. Jane Doe" value={newTeacher.name} onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Username</label>
            <input className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="jane.doe" value={newTeacher.username} onChange={(e) => setNewTeacher({ ...newTeacher, username: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Email (for login)</label>
            <input type="email" className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="jane@college.edu" value={newTeacher.email} onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Password</label>
            <input type="password" className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="••••••••" value={newTeacher.password} onChange={(e) => setNewTeacher({ ...newTeacher, password: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1">Offline PIN (4 digits)</label>
            <input className="w-full px-3 py-2.5 bg-slate-950 border border-slate-800 rounded-lg text-slate-200 focus:ring-2 focus:ring-indigo-500" placeholder="1234" maxLength={4} value={newTeacher.offline_pin} onChange={(e) => setNewTeacher({ ...newTeacher, offline_pin: e.target.value.replace(/\D/g, '') })} />
          </div>
          <button onClick={createTeacher} disabled={modalLoading || !newTeacher.name || !newTeacher.email || !newTeacher.password}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Creating...' : 'Create Teacher'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
