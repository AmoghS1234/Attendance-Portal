import { Plus, Trash2, Search, Tag, ChevronDown, Loader2 } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { useRfidTags } from '../hooks/useRfidTags'
import type { RfidItem } from '../services/rfid'

export default function RfidTags() {
  const {
    user,
    loading,
    tags,
    subjects,
    subBatches,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newTag,
    setNewTag,
    createTag,
    deleteTag
  } = useRfidTags()

  const formatSubjectClass = (sub?: { classes?: { name: string } | null; subject_classes?: { classes?: { name: string } | null }[] } | null) => {
    if (!sub) return '—'
    const primary = sub.classes?.name || ''
    const extras = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) || []
    if (extras.length > 0) {
      return primary ? `${primary} + ${extras.join(' + ')}` : extras.join(' + ')
    }
    return primary || '—'
  }

  const columns: Column<RfidItem>[] = [
    { header: 'Tag UID', accessor: (t) => <span className="font-mono text-emerald-400 font-medium">{t.tag_id}</span> },
    { header: 'Label', accessor: (t) => <span className="text-foreground">{t.label}</span> },
    { header: 'Subject', accessor: (t) => t.subjects?.name || '—' },
    { header: 'Class', accessor: (t) => formatSubjectClass(t.subjects) },
    { 
      header: 'Batch', 
      accessor: (t) => t.sub_batches?.name ? (
        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
          {t.sub_batches.name}
        </span>
      ) : (
        <span className="text-muted-foreground text-xs">All Batches</span>
      ) 
    },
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
        <DataTable data={tags} columns={columns} keyExtractor={(t) => t.tag_id} emptyMessage="No RFID tags mapped" />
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
              <select 
                className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8" 
                value={newTag.subject_id} 
                onChange={(e) => setNewTag({ ...newTag, subject_id: e.target.value, sub_batch_id: '' })}
              >
                <option value="">— Select Subject —</option>
                {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({formatSubjectClass(s)} - {s.users?.name})</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Target Lab Batch (Optional)</label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 disabled:opacity-50" 
                value={newTag.sub_batch_id} 
                disabled={!newTag.subject_id}
                onChange={(e) => setNewTag({ ...newTag, sub_batch_id: e.target.value })}
              >
                <option value="">— Entire Class (All Batches) —</option>
                {(() => {
                  const selSub = subjects.find(s => s.id === newTag.subject_id)
                  const allowedClassIds = new Set<string>()
                  if (selSub?.class_id) allowedClassIds.add(selSub.class_id)
                  selSub?.subject_classes?.forEach(sc => { if (sc.class_id) allowedClassIds.add(sc.class_id) })
                  return subBatches
                    .filter(b => allowedClassIds.has(b.class_id))
                    .map((b) => <option key={b.id} value={b.id}>{b.name}</option>)
                })()}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {!newTag.subject_id 
                ? 'Select a subject first to view its available lab batches.' 
                : 'If selected, this card will launch an attendance session specifically for this lab batch.'}
            </p>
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
