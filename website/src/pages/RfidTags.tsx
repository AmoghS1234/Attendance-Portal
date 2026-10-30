import { Plus, Trash2, Search, Tag, ChevronDown, Loader2, Pencil } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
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
    deleteTag,
    showEditModal,
    setShowEditModal,
    editTagForm,
    setEditTagForm,
    openEditModal,
    saveEditTag
  } = useRfidTags()

  const formatSubjectClass = (sub?: { classes?: { name: string } | null; subject_classes?: { classes?: { name: string } | null }[] } | null) => {
    if (!sub) return '—'
    const extras = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) as string[] || []
    const all = sub.classes?.name ? [sub.classes.name, ...extras] : extras
    const unique = Array.from(new Set(all))
    return unique.length > 0 ? unique.join(' + ') : '—'
  }

  const columns: Column<RfidItem>[] = [
    { 
      header: 'Card UID', 
      accessor: (t) => (
        <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
          {t.tag_id}
        </span>
      ) 
    },
    { 
      header: 'Card Label', 
      accessor: (t) => <span className="font-medium text-foreground text-sm">{t.label}</span> 
    },
    { 
      header: 'Mapped Subject', 
      accessor: (t) => <span className="text-sm text-foreground">{t.subjects?.name || '—'}</span> 
    },
    { 
      header: 'Class / Section', 
      accessor: (t) => <span className="text-xs text-muted-foreground">{formatSubjectClass(t.subjects)}</span> 
    },
    { 
      header: 'Target Batch', 
      accessor: (t) => t.sub_batches?.name ? (
        <Badge variant="default" size="sm">{t.sub_batches.name}</Badge>
      ) : (
        <span className="text-muted-foreground text-xs">All Batches</span>
      ) 
    },
    { 
      header: 'Faculty Instructor', 
      accessor: (t) => <span className="text-xs text-muted-foreground">{t.subjects?.users?.name || '—'}</span> 
    },
    { 
      header: '', 
      accessor: (t) => (
        user?.role === 'admin' ? (
          <div className="flex items-center justify-end gap-1">
            <button 
              onClick={() => openEditModal(t)} 
              className="text-muted-foreground hover:text-primary transition-colors p-1.5 rounded hover:bg-muted"
              title="Edit Tag Mapping"
            >
              <Pencil className="w-4 h-4" />
            </button>
            <button 
              onClick={() => deleteTag(t.tag_id)} 
              className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10"
              title="Unmap RFID Tag"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ) : null
      ) 
    }
  ]

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  )

  return (
    <div className="space-y-6 page-enter">
      {/* Title & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground tracking-tight">RFID Card Mappings</h1>
            <Badge variant="secondary" size="sm">{tags.length} Cards</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Map physical NFC cards to academic courses for instant tap-to-start attendance on the Raspberry Pi
          </p>
        </div>
        {user?.role === 'admin' && (
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => { setShowModal(true); setModalError(null); }}
          >
            Map RFID Card
          </Button>
        )}
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search tags, UIDs, labels..."
          className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
        <DataTable data={tags} columns={columns} keyExtractor={(t) => t.tag_id} emptyMessage="No RFID tags mapped yet" />
      </div>

      {/* Map Tag Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><Tag className="w-5 h-5 text-primary" /> Map RFID Tag</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              RFID Card UID
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm font-mono" 
              placeholder="e.g. 742918471928" 
              value={newTag.tag_id} 
              onChange={(e) => setNewTag({ ...newTag, tag_id: e.target.value.trim() })} 
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Use <code>python3 pi-appliance/scripts/read_tag.py</code> on your Pi to read any card UID.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Select Course / Subject
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={newTag.subject_id} 
                onChange={(e) => setNewTag({ ...newTag, subject_id: e.target.value, sub_batch_id: '' })}
              >
                <option value="">— Select Subject —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatSubjectClass(s)} - {s.users?.name})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Target Lab Batch (Optional)
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm disabled:opacity-50" 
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
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              {!newTag.subject_id 
                ? 'Select a subject first to view its available lab batches.' 
                : 'If selected, tapping this card will launch an attendance session specifically for this lab batch.'}
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Card Display Label
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Dr. Jane — OS Lab" 
              value={newTag.label} 
              onChange={(e) => setNewTag({ ...newTag, label: e.target.value })} 
            />
          </div>

          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!newTag.tag_id || !newTag.subject_id || !newTag.label} 
              onClick={createTag}
            >
              Map RFID Tag
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit RFID Tag Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit RFID Card Mapping"
        subtitle="Update the card label, mapped academic course, or specific lab batch"
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Card UID (Hardware ID)
            </label>
            <input 
              className="w-full px-3 py-2 bg-muted/50 border border-input rounded-lg text-foreground font-mono text-sm cursor-not-allowed opacity-80" 
              value={editTagForm.tag_id} 
              disabled
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Select Academic Subject *
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={editTagForm.subject_id} 
                onChange={(e) => setEditTagForm({ ...editTagForm, subject_id: e.target.value, sub_batch_id: '' })}
              >
                <option value="">— Select Academic Subject —</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({formatSubjectClass(s)}) {s.users?.name ? `— Prof. ${s.users.name}` : ''}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Practical Lab Sub-Batch (Optional)
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm disabled:opacity-50" 
                value={editTagForm.sub_batch_id} 
                disabled={!editTagForm.subject_id}
                onChange={(e) => setEditTagForm({ ...editTagForm, sub_batch_id: e.target.value })}
              >
                <option value="">— Entire Class (All Batches) —</option>
                {(() => {
                  const selSub = subjects.find(s => s.id === editTagForm.subject_id)
                  const allowedClassIds = new Set<string>()
                  if (selSub?.class_id) allowedClassIds.add(selSub.class_id)
                  selSub?.subject_classes?.forEach(sc => { if (sc.class_id) allowedClassIds.add(sc.class_id) })
                  return subBatches
                    .filter(b => allowedClassIds.has(b.class_id))
                    .map((b) => <option key={b.id} value={b.id}>{b.name}</option>)
                })()}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Card Display Label *
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Dr. Jane — OS Lab" 
              value={editTagForm.label} 
              onChange={(e) => setEditTagForm({ ...editTagForm, label: e.target.value })} 
            />
          </div>

          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowEditModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!editTagForm.subject_id || !editTagForm.label.trim()} 
              onClick={saveEditTag}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
