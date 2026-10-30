import { Plus, Trash2, Search, Loader2, X, Pencil, ShieldAlert } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useClasses } from '../hooks/useClasses'
import { useAuth } from '../contexts/AuthContext'
import type { ClassItem } from '../services/classes'

export default function Classes() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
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
    deleteSubBatch,
    editClassName,
    setEditClassName,
    showEditClassModal,
    setShowEditClassModal,
    openEditClassModal,
    saveEditClass,
    editBatchName,
    setEditBatchName,
    showEditBatchModal,
    setShowEditBatchModal,
    openEditBatchModal,
    saveEditBatch
  } = useClasses()

  const columns: Column<ClassItem>[] = [
    { 
      header: 'Class / Section', 
      accessor: (c) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground text-sm">{c.name}</span>
          {isAdmin && (
            <button
              onClick={() => openEditClassModal(c)}
              className="text-muted-foreground hover:text-primary transition-colors p-1 rounded hover:bg-muted"
              title="Rename Class / Section"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )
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
                {isAdmin && (
                  <>
                    <button
                      onClick={() => openEditBatchModal(b)}
                      className="hover:text-foreground p-0.5 rounded transition-colors"
                      title={`Rename ${b.name}`}
                    >
                      <Pencil className="w-2.5 h-2.5" />
                    </button>
                    <button
                      onClick={() => deleteSubBatch(b.id, b.name)}
                      className="hover:text-red-400 p-0.5 rounded transition-colors"
                      title={`Delete ${b.name}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </>
                )}
              </span>
            ))}
            {isAdmin && (
              <button
                onClick={() => {
                  setSelectedClassForBatch(c)
                  setNewBatchName('')
                  setShowBatchModal(true)
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground border border-border transition-colors cursor-pointer"
                title="Add Lab Batch"
              >
                <Plus className="w-3 h-3" /> Add Batch
              </button>
            )}
          </div>
        )
      } 
    },
    { 
      header: 'Total Students', 
      accessor: (c) => (
        <Badge variant="secondary" size="sm">
          {studentCounts[c.id] || 0} enrolled
        </Badge>
      ) 
    },
    { 
      header: '', 
      accessor: (c) => (
        isAdmin ? (
          <button 
            onClick={() => deleteClass(c.id)} 
            className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10 float-right cursor-pointer"
            title="Delete Section"
          >
            <Trash2 className="w-4 h-4" />
          </button>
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Classes &amp; Lab Batches</h1>
            <Badge variant="secondary" size="sm">{classes.length} Classes</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage academic sections and subdivided lab/tutorial practical batches
          </p>
        </div>
        {isAdmin && (
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => { setShowModal(true); setModalError(null); }}
          >
            Add Class
          </Button>
        )}
      </div>

      {!isAdmin && (
        <div className="bg-secondary/40 border border-border px-4 py-2.5 rounded-lg text-xs text-muted-foreground flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
          <span>Class and section structure is managed by administrators. Instructors have read-only view.</span>
        </div>
      )}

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
        title="Create Class / Section"
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Class / Section Name
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. 5th Sem CSE - Section A" 
              value={newClassName} 
              onChange={(e) => setNewClassName(e.target.value)} 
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
              disabled={!newClassName.trim()} 
              onClick={createClass}
            >
              Create Class
            </Button>
          </div>
        </div>
      </Modal>

      {/* Create Sub-Batch Modal */}
      <Modal
        isOpen={showBatchModal}
        onClose={() => setShowBatchModal(false)}
        title={`Add Lab Batch to ${selectedClassForBatch?.name || ''}`}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Sub-Batch Name
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Batch A1 (Roll 1-30)" 
              value={newBatchName} 
              onChange={(e) => setNewBatchName(e.target.value)} 
            />
            <p className="text-[11px] text-muted-foreground mt-1.5">
              Used for splitting practical laboratory sessions, tutorials, or project batches.
            </p>
          </div>
          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowBatchModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!newBatchName.trim()} 
              onClick={createSubBatch}
            >
              Add Lab Batch
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Class Modal */}
      <Modal
        isOpen={showEditClassModal}
        onClose={() => setShowEditClassModal(false)}
        title="Rename Class / Section"
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Class / Section Name
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. 5th Sem CSE - Section A" 
              value={editClassName} 
              onChange={(e) => setEditClassName(e.target.value)} 
            />
          </div>
          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowEditClassModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!editClassName.trim()} 
              onClick={saveEditClass}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Sub-Batch Modal */}
      <Modal
        isOpen={showEditBatchModal}
        onClose={() => setShowEditBatchModal(false)}
        title="Rename Lab Sub-Batch"
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Sub-Batch Name
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Batch A1 (Roll 1-30)" 
              value={editBatchName} 
              onChange={(e) => setEditBatchName(e.target.value)} 
            />
          </div>
          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowEditBatchModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!editBatchName.trim()} 
              onClick={saveEditBatch}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
