import { useEffect, useState } from 'react'
import { Plus, Trash2, Search, Tag, ChevronDown, Loader2 } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'

export default function RfidTags() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [tags, setTags] = useState<any[]>([])
  const [subjects, setSubjects] = useState<any[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showModal, setShowModal] = useState(false)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [newTag, setNewTag] = useState({ tag_id: '', subject_id: '', label: '' })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    const [tagRes, subRes] = await Promise.all([
      supabase.from('rfid_tags').select('*, subjects(name, users(name), classes(name))').order('created_at', { ascending: false }),
      supabase.from('subjects').select('id, name, users(name), classes(name)')
    ])
    if (tagRes.data) setTags(tagRes.data)
    if (subRes.data) setSubjects(subRes.data)
    setLoading(false)
  }

  const createTag = async () => {
    setModalLoading(true)
    setModalError(null)

    const { error } = await supabase.from('rfid_tags').upsert({
      tag_id: newTag.tag_id.trim(),
      subject_id: newTag.subject_id,
      label: newTag.label,
    })

    if (error) { setModalError(error.message); setModalLoading(false); return }
    setShowModal(false)
    setNewTag({ tag_id: '', subject_id: '', label: '' })
    setModalLoading(false)
    fetchData()
  }

  const deleteTag = async (tag_id: string) => {
    if (!confirm(`Remove RFID tag ${tag_id}?`)) return
    const { data, error } = await supabase.from('rfid_tags').delete().eq('tag_id', tag_id).select()
    if (error) alert(error.message)
    else if (!data || data.length === 0) alert('Deletion failed. You may not have permission to delete this tag.')
    else fetchData()
  }

  const filteredTags = tags.filter(t => 
    t.tag_id.toLowerCase().includes(searchQuery.toLowerCase()) || 
    t.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.subjects?.name?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const columns: Column<any>[] = [
    { header: 'Tag UID', accessor: (t) => <span className="font-mono text-emerald-400 font-medium">{t.tag_id}</span> },
    { header: 'Label', accessor: (t) => <span className="text-foreground">{t.label}</span> },
    { header: 'Subject', accessor: (t) => t.subjects?.name || '—' },
    { header: 'Class', accessor: (t) => t.subjects?.classes?.name || '—' },
    { header: 'Teacher', accessor: (t) => t.subjects?.users?.name || '—' },
    { 
      header: '', 
      accessor: (t) => (
        user?.role === 'admin' ? (
          <button onClick={() => deleteTag(t.tag_id)} className="text-muted-foreground hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 float-right">
            <Trash2 className="w-4 h-4" />
          </button>
        ) : null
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
          <h1 className="text-2xl font-bold text-foreground tracking-tight">RFID Tags</h1>
          <p className="text-muted-foreground mt-1">Map physical RFID cards to subjects</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setModalError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-foreground text-sm font-semibold rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" /> Map Tag
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tags..."
          className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
        <DataTable data={filteredTags} columns={columns} keyExtractor={(t) => t.tag_id} emptyMessage="No RFID tags mapped" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><Tag className="w-5 h-5 text-primary" /> Map RFID Tag</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Tag UID</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary font-mono uppercase" placeholder="A1B2C3D4" value={newTag.tag_id} onChange={(e) => setNewTag({ ...newTag, tag_id: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Subject</label>
            <div className="relative">
              <select className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8" value={newTag.subject_id} onChange={(e) => setNewTag({ ...newTag, subject_id: e.target.value })}>
                <option value="">— Select Subject —</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.classes?.name} - {s.users?.name})</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Display Label</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="Dr. Jane — OS Lab" value={newTag.label} onChange={(e) => setNewTag({ ...newTag, label: e.target.value })} />
          </div>
          <button onClick={createTag} disabled={modalLoading || !newTag.tag_id || !newTag.subject_id || !newTag.label}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-foreground font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Mapping...' : 'Map RFID Tag'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
