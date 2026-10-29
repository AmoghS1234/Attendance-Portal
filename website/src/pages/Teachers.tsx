import { Plus, Trash2, Search, UserPlus, Loader2, Mail, Pencil } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useTeachers } from '../hooks/useTeachers'
import type { TeacherItem } from '../services/teachers'

export default function Teachers() {
  const {
    loading,
    teachers,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newTeacher,
    setNewTeacher,
    createTeacher,
    deleteTeacher,
    showEditModal,
    setShowEditModal,
    editTeacherForm,
    setEditTeacherForm,
    openEditModal,
    saveEditTeacher
  } = useTeachers()

  const columns: Column<TeacherItem>[] = [
    { 
      header: 'Faculty Name', 
      accessor: (t) => <span className="font-semibold text-foreground text-sm">{t.name}</span> 
    },
    { 
      header: 'Login Email', 
      accessor: (t) => t.email ? (
        <span className="text-xs text-muted-foreground flex items-center gap-1.5 font-mono">
          <Mail className="w-3.5 h-3.5 text-primary" /> {t.email}
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">—</span>
      ) 
    },
    { 
      header: 'Username', 
      accessor: (t) => <span className="font-mono text-xs text-primary font-medium">{t.username}</span> 
    },
    { 
      header: 'Role', 
      accessor: () => <Badge variant="secondary" size="sm">Instructor</Badge> 
    },
    { 
      header: 'Created Date', 
      accessor: (t) => <span className="text-xs text-muted-foreground">{new Date(t.created_at).toLocaleDateString()}</span> 
    },
    { 
      header: '', 
      accessor: (t) => (
        <div className="flex items-center justify-end gap-1">
          <button 
            onClick={() => openEditModal(t)} 
            className="text-muted-foreground hover:text-primary transition-colors p-1.5 rounded hover:bg-muted"
            title="Edit Faculty Member"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button 
            onClick={() => deleteTeacher(t.id, t.name)} 
            className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10"
            title="Delete Teacher"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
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
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Faculty &amp; Staff</h1>
            <Badge variant="secondary" size="sm">{teachers.length} Members</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage teaching staff credentials and course instructor accounts
          </p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => { setShowModal(true); setModalError(null); }}
        >
          Add Faculty Member
        </Button>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search faculty by name, email, username..."
          className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
        <DataTable data={teachers} columns={columns} keyExtractor={(t) => t.id} emptyMessage="No teachers found" />
      </div>

      {/* Create Teacher Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><UserPlus className="w-5 h-5 text-primary" /> Register Faculty Member</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Full Name
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Dr. Jane Doe" 
              value={newTeacher.name} 
              onChange={(e) => setNewTeacher({ ...newTeacher, name: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Username
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm font-mono" 
              placeholder="e.g. jane.doe" 
              value={newTeacher.username} 
              onChange={(e) => setNewTeacher({ ...newTeacher, username: e.target.value.toLowerCase() })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Official Email (Used for Login)
            </label>
            <input 
              type="email" 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="jane@college.edu" 
              value={newTeacher.email} 
              onChange={(e) => setNewTeacher({ ...newTeacher, email: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Account Password
            </label>
            <input 
              type="password" 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="••••••••" 
              value={newTeacher.password} 
              onChange={(e) => setNewTeacher({ ...newTeacher, password: e.target.value })} 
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
              disabled={!newTeacher.name || !newTeacher.email || !newTeacher.password || !newTeacher.username} 
              onClick={createTeacher}
            >
              Create Account
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Teacher Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Faculty Member"
        subtitle="Update name or system username for this faculty member"
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Full Name *
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Dr. Jane Smith" 
              value={editTeacherForm.name} 
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, name: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Username *
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm font-mono" 
              placeholder="e.g. janesmith" 
              value={editTeacherForm.username} 
              onChange={(e) => setEditTeacherForm({ ...editTeacherForm, username: e.target.value.toLowerCase().replace(/\s+/g, '') })} 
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
              disabled={!editTeacherForm.name.trim() || !editTeacherForm.username.trim()} 
              onClick={saveEditTeacher}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
