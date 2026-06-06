import { useEffect, useState } from 'react'
import { Plus, Trash2, Search, GraduationCap, ChevronDown, Unlink, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'

export default function Students() {
  const [loading, setLoading] = useState(true)
  const [students, setStudents] = useState<any[]>([])
  const [classes, setClasses] = useState<any[]>([])
  const [devices, setDevices] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [user, setUser] = useState<any>(null)
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newStudent, setNewStudent] = useState({ usn: '', name: '', class_id: '' })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const { data: { user: authUser } } = await supabase.auth.getUser()
    if (authUser) {
      const { data: profile } = await supabase.from('users').select('*').eq('id', authUser.id).single()
      setUser(profile)
    }

    const [s, c, d] = await Promise.all([
      supabase.from('students').select('*, classes(name)').order('usn', { ascending: true }),
      supabase.from('classes').select('id, name'),
      supabase.from('device_registry').select('usn, mac_address')
    ])
    if (s.data) setStudents(s.data)
    if (c.data) setClasses(c.data)
    if (d.data) setDevices(d.data)
    setLoading(false)
  }

  const createStudent = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('students').insert({
      usn: newStudent.usn.toUpperCase(),
      name: newStudent.name,
      class_id: newStudent.class_id || null,
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewStudent({ usn: '', name: '', class_id: '' })
    setModalLoading(false)
    fetchData()
  }

  const deleteStudent = async (usn: string) => {
    if (!confirm(`Permanently delete student ${usn}?`)) return
    await supabase.from('device_registry').delete().eq('usn', usn)
    const { error } = await supabase.from('students').delete().eq('usn', usn)
    if (error) alert(error.message)
    else fetchData()
  }

  const unlinkDevice = async (usn: string) => {
    if (!confirm(`Unlink registered device for student ${usn}? They will be able to register a new device next time they mark attendance.`)) return
    const { error } = await supabase.from('device_registry').delete().eq('usn', usn)
    if (error) alert(error.message)
    else fetchData()
  }

  const filteredStudents = students.filter(s => 
    s.usn.toLowerCase().includes(searchQuery.toLowerCase()) || 
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.classes?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const columns: Column<any>[] = [
    { header: 'USN', accessor: (s) => <span className="font-mono text-indigo-300 font-medium">{s.usn}</span> },
    { header: 'Name', accessor: (s) => <span className="text-foreground">{s.name}</span> },
    { header: 'Class', accessor: (s) => s.classes?.name || <span className="text-amber-400 text-xs font-medium bg-amber-400/10 px-2 py-1 rounded">Unassigned</span> },
    { 
      header: 'Device Status', 
      accessor: (s) => {
        const device = devices.find(d => d.usn === s.usn)
        if (device) {
          if (user?.role === 'admin') {
            return <span className="font-mono text-xs text-emerald-400 bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">{device.mac_address}</span>
          }
          return <span className="text-xs text-emerald-400 font-medium bg-emerald-500/10 px-2 py-1 rounded border border-emerald-500/20">Registered</span>
        }
        return <span className="text-xs text-muted-foreground font-medium bg-secondary px-2 py-1 rounded border border-border">Not Registered</span>
      } 
    },
    { 
      header: 'Actions', 
      accessor: (s) => (
        <div className="flex items-center justify-end gap-2">
          {user?.role === 'admin' && devices.find(d => d.usn === s.usn) && (
            <button onClick={() => unlinkDevice(s.usn)} title="Unlink Device" className="text-muted-foreground hover:text-orange-400 transition-colors p-1 rounded hover:bg-orange-500/10">
              <Unlink className="w-4 h-4" />
            </button>
          )}
          {user?.role === 'admin' && (
            <button onClick={() => deleteStudent(s.usn)} title="Delete Student" className="text-muted-foreground hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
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
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Students</h1>
          <p className="text-muted-foreground mt-1">Manage student roster and class assignments</p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={() => { setShowModal(true); setModalError(null); }}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-foreground text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Student
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search students..."
          className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
        <DataTable data={filteredStudents} columns={columns} keyExtractor={(s) => s.usn} emptyMessage="No students found" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" /> Add Student</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">USN</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary font-mono uppercase" placeholder="1RV22CS001" value={newStudent.usn} onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Full Name</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="John Doe" value={newStudent.name} onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Assign to Class</label>
            <div className="relative">
              <select className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8" value={newStudent.class_id} onChange={(e) => setNewStudent({ ...newStudent, class_id: e.target.value })}>
                <option value="">— No Class —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
          <button onClick={createStudent} disabled={modalLoading || !newStudent.usn || !newStudent.name}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-foreground font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Adding...' : 'Add Student'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
