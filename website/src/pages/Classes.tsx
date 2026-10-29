import { Plus, Trash2, Search, Users, Loader2, Layers, X } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { useClasses } from '../hooks/useClasses'
import type { ClassItem } from '../services/classes'

export default function Classes() {
  const {
    loading,
    classes,
    subBatches,
    studentCounts,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newClassName,
    setNewClassName,
    createClass,
    deleteClass,
    showBatchModal,
    setShowBatchModal,
    selectedClassForBatch,
    setSelectedClassForBatch,
    newBatchName,
    setNewBatchName,
    createSubBatch,
    deleteSubBatch
  } = useClasses()

  const columns: Column<ClassItem>[] = [
    { 
      header: 'Class / Section', 
      accessor: (c) => <span className="font-semibold text-foreground text-sm">{c.name}</span> 
    },
    { 
      header: 'Lab Sub-Batches', 
      accessor: (c) => {
        const batches = subBatches.filter((b) => b.class_id === c.id)
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {batches.map((b) => (
              <span
                key={b.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary border border-primary/20"
              >
                {b.name}
                <button
                  onClick={() => deleteSubBatch(b.id, b.name)}
                  className="hover:text-red-400 p-0.5 rounded transition-colors"
                  title={`Delete ${b.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
            <button
              onClick={() => {
                setSelectedClassForBatch(c)
                setNewBatchName('')
                setShowBatchModal(true)
              }}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground border border-border transition-colors"
              title="Add Lab Batch"
            >
              <Plus className="w-3 h-3" /> Add Batch
            </button>
          </div>
        )
      } 
    },
    { 
      header: 'Total Students', 
      accessor: (c) => (
        <span className="px-2.5 py-1 rounded bg-secondary text-foreground text-xs font-medium border border-border">
          {studentCounts[c.id] || 0} enrolled
        </span>
      ) 
    },
    { 
      header: '', 
      accessor: (c) => (
        <button onClick={() => deleteClass(c.id)} className="text-muted-foreground hover:text-red-400 transition-colors p-1.5 rounded hover:bg-red-500/10 float-right">
          <Trash2 className="w-4 h-4" />
        </button>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Classes &amp; Lab Batches</h1>
          <p className="text-muted-foreground mt-1">Manage academic sections and subdivided lab/tutorial practical batches</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setModalError(null); }}
          className="flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-white text-sm font-semibold rounded-lg transition-colors shrink-0 shadow-xs"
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
          className="w-full pl-9 pr-3 py-2 bg-card border border-border rounded-lg text-foreground placeholder-muted-foreground text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
        <DataTable data={classes} columns={columns} keyExtractor={(c) => c.id} emptyMessage="No classes found" />
      </div>

      {/* Create Class Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><Users className="w-5 h-5 text-primary" /> Create Class / Section</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Class / Section Name</label>
            <input 
              className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" 
              placeholder="e.g. 5th Sem CSE - Section A" 
              value={newClassName} 
              onChange={(e) => setNewClassName(e.target.value)} 
            />
          </div>
          <button 
            onClick={createClass} 
            disabled={modalLoading || !newClassName.trim()}
            className="w-full py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors mt-6 shadow-xs"
          >
            {modalLoading ? 'Creating...' : 'Create Class'}
          </button>
        </div>
      </Modal>

      {/* Create Sub-Batch Modal */}
      <Modal
        isOpen={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        title={
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-primary" /> 
            Add Lab Batch to {selectedClassForBatch?.name}
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Sub-Batch Name</label>
            <input 
              className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" 
              placeholder="e.g. Batch A1 (Roll 1-30)" 
              value={newBatchName} 
              onChange={(e) => setNewBatchName(e.target.value)} 
            />
            <p className="text-xs text-muted-foreground mt-1.5">
              Used for splitting practical laboratory sessions, tutorials, or project batches.
            </p>
          </div>
          <button 
            onClick={createSubBatch} 
            disabled={modalLoading || !newBatchName.trim()}
            className="w-full py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg transition-colors mt-6 shadow-xs"
          >
            {modalLoading ? 'Adding...' : 'Add Lab Batch'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
