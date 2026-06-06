import { useEffect, useState } from 'react'
import { Plus, Trash2, Search, Users, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'

export default function Classes() {
  const [loading, setLoading] = useState(true)
  const [classes, setClasses] = useState<any[]>([])
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({})
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newClass, setNewClass] = useState({ name: '' })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [c, s] = await Promise.all([
      supabase.from('classes').select('*').order('created_at', { ascending: false }),
      supabase.from('students').select('class_id')
    ])
    if (c.data) setClasses(c.data)
    
    if (s.data) {
      const counts: Record<string, number> = {}
      s.data.forEach(student => {
        if (student.class_id) {
          counts[student.class_id] = (counts[student.class_id] || 0) + 1
        }
      })
      setStudentCounts(counts)
    }
    setLoading(false)
  }

  const createClass = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('classes').insert({
      name: newClass.name,
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewClass({ name: '' })
    setModalLoading(false)
    fetchData()
  }

  const deleteClass = async (id: string) => {
    if (!confirm('Permanently delete this class? Students in this class will be unassigned.')) return
    await supabase.from('students').update({ class_id: null }).eq('class_id', id)
    // Need to also clean up subjects linked to this class in the backend logic, but handled by cascade ideally.
    const { error } = await supabase.from('classes').delete().eq('id', id)
    if (error) alert(error.message)
    else fetchData()
  }

  const filteredClasses = classes.filter(c => 
    c.name.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const columns: Column<any>[] = [
    { header: 'Class Name', accessor: (c) => <span className="font-medium text-foreground">{c.name}</span> },
    { 
      header: 'Students', 
      accessor: (c) => (
        <span className="px-2 py-1 rounded bg-secondary text-muted-foreground text-xs font-medium border border-border">
          {studentCounts[c.id] || 0}
        </span>
      ) 
    },
    { 
      header: '', 
      accessor: (c) => (
        <button onClick={() => deleteClass(c.id)} className="text-muted-foreground hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 float-right">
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
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Classes</h1>
          <p className="text-muted-foreground mt-1">Manage student groups (e.g., CS-A)</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setModalError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-foreground text-sm font-semibold rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" /> Add Class
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search classes..."
          className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
        <DataTable data={filteredClasses} columns={columns} keyExtractor={(c) => c.id} emptyMessage="No classes found" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><Users className="w-5 h-5 text-primary" /> Create Class</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Class Name</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="CS-A Section" value={newClass.name} onChange={(e) => setNewClass({ ...newClass, name: e.target.value })} />
          </div>
          <button onClick={createClass} disabled={modalLoading || !newClass.name}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-foreground font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Creating...' : 'Create Class'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
