import { Plus, Trash2, Search, BookOpen, ChevronDown, Loader2 } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { useSubjects } from '../hooks/useSubjects'
import type { SubjectItem } from '../services/subjects'

export default function Subjects() {
  const {
    user,
    loading,
    subjects,
    teachers,
    classes,
    searchQuery,
    setSearchQuery,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newSubject,
    setNewSubject,
    createSubject,
    deleteSubject
  } = useSubjects()

  const columns: Column<SubjectItem>[] = [
    { header: 'Subject Code', accessor: (s) => <span className="font-semibold text-primary">{s.code}</span> },
    { header: 'Subject Name', accessor: (s) => <span className="font-medium text-foreground">{s.name}</span> },
    { 
      header: 'Classes / Sections', 
      accessor: (s) => {
        const extraNames = s.subject_classes?.map((sc) => sc.classes?.name).filter(Boolean) || []
        const allNames = [s.classes?.name, ...extraNames].filter(Boolean)
        return (
          <div className="flex flex-wrap gap-1">
            {allNames.map((name, i) => (
              <span key={i} className="px-2 py-0.5 rounded text-xs font-medium bg-secondary text-foreground border border-border">
                {name}
              </span>
            ))}
          </div>
        )
      } 
    },
    { header: 'Teacher', accessor: (s) => s.users?.name || '—' },
    { 
      header: '', 
      accessor: (s) => user?.role === 'admin' ? (
        <button onClick={() => deleteSubject(s.id)} className="text-muted-foreground hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 float-right">
          <Trash2 className="w-4 h-4" />
        </button>
      ) : null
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
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Subjects</h1>
          <p className="text-muted-foreground mt-1">Manage subjects and assign them to teachers and classes</p>
        </div>
        {user?.role === 'admin' && (
          <button
            onClick={() => { setShowModal(true); setModalError(null); }}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-foreground text-sm font-semibold rounded-lg transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Subject
          </button>
        )}
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search subjects..."
          className="w-full pl-9 pr-3 py-2 bg-card border border-border backdrop-blur-md rounded-lg text-foreground placeholder-zinc-500 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      <div className="bg-card border border-border backdrop-blur-md rounded-2xl overflow-hidden">
        <DataTable data={subjects} columns={columns} keyExtractor={(s) => s.id} emptyMessage="No subjects found" />
      </div>

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-primary" /> Create Subject</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Subject Code</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary uppercase" placeholder="CS101" maxLength={8} value={newSubject.code} onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value.toUpperCase() })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Subject Name</label>
            <input className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary" placeholder="Operating Systems" value={newSubject.name} onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })} />
          </div>
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Primary Class / Section</label>
            <div className="relative">
              <select className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8" value={newSubject.class_id} onChange={(e) => setNewSubject({ ...newSubject, class_id: e.target.value })}>
                <option value="">— Select Primary Class —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
          {newSubject.class_id && (
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">Additional Joint Classes (Optional for Multi-Section Lectures)</label>
              <div className="flex flex-wrap gap-2 mt-1">
                {classes.filter(c => c.id !== newSubject.class_id).map((c) => {
                  const isSelected = newSubject.additional_class_ids?.includes(c.id)
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        const current = newSubject.additional_class_ids || []
                        const next = isSelected ? current.filter(id => id !== c.id) : [...current, c.id]
                        setNewSubject({ ...newSubject, additional_class_ids: next })
                      }}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold border transition-colors ${
                        isSelected
                          ? 'bg-primary text-white border-primary'
                          : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '} {c.name}
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Select other sections that attend this joint lecture simultaneously (e.g. CS-A + CS-B).
              </p>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-muted-foreground mb-1">Assign Teacher</label>
            <div className="relative">
              <select className="w-full px-3 py-2.5 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8" value={newSubject.teacher_id} onChange={(e) => setNewSubject({ ...newSubject, teacher_id: e.target.value })}>
                <option value="">— Select Teacher —</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-3 pointer-events-none" />
            </div>
          </div>
          <button onClick={createSubject} disabled={modalLoading || !newSubject.name || !newSubject.code || !newSubject.class_id || !newSubject.teacher_id}
            className="w-full py-2.5 bg-indigo-500 hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed text-foreground font-semibold rounded-lg transition-colors mt-6">
            {modalLoading ? 'Creating...' : 'Create Subject'}
          </button>
        </div>
      </Modal>
    </div>
  )
}
