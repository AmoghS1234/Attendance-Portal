import { Plus, Trash2, Search, BookOpen, ChevronDown, Loader2 } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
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
    { 
      header: 'Course Code', 
      accessor: (s) => (
        <span className="font-mono text-xs font-bold text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded">
          {s.code}
        </span>
      ) 
    },
    { 
      header: 'Course Title', 
      accessor: (s) => <span className="font-semibold text-foreground text-sm">{s.name}</span> 
    },
    { 
      header: 'Enrolled Classes', 
      accessor: (s) => {
        const extraNames = s.subject_classes?.map((sc) => sc.classes?.name).filter(Boolean) || []
        const allNames = [s.classes?.name, ...extraNames].filter(Boolean)
        return (
          <div className="flex flex-wrap gap-1">
            {allNames.map((name, i) => (
              <Badge key={i} variant="secondary" size="sm">
                {name}
              </Badge>
            ))}
          </div>
        )
      } 
    },
    { 
      header: 'Instructional Staff', 
      accessor: (s) => {
        const coTeachers = s.subject_teachers?.map(st => st.users?.name).filter(Boolean) || []
        return (
          <div>
            <span className="text-sm font-medium text-foreground block">{s.users?.name || '—'}</span>
            {coTeachers.length > 0 && (
              <span className="text-[11px] text-muted-foreground block">
                + {coTeachers.join(', ')} (Co-Faculty)
              </span>
            )}
          </div>
        )
      } 
    },
    { 
      header: '', 
      accessor: (s) => user?.role === 'admin' ? (
        <button 
          onClick={() => deleteSubject(s.id)} 
          className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10 float-right"
          title="Delete Course"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      ) : null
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
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Course Catalog</h1>
            <Badge variant="secondary" size="sm">{subjects.length} Subjects</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Configure academic courses, multi-section combined batches, and faculty instructor assignments
          </p>
        </div>
        
        {user?.role === 'admin' && (
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => { setShowModal(true); setModalError(null); }}
          >
            Create Subject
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
          placeholder="Search courses, codes, faculty..."
          className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
        />
      </div>

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
        <DataTable data={subjects} columns={columns} keyExtractor={(s) => s.id} emptyMessage="No subjects found" />
      </div>

      {/* Create Subject Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><BookOpen className="w-5 h-5 text-primary" /> Create Academic Subject</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Course Code
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm font-mono uppercase" 
              placeholder="e.g. CS301" 
              maxLength={10} 
              value={newSubject.code} 
              onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value.toUpperCase() })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Course Title
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Operating Systems" 
              value={newSubject.name} 
              onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Primary Class / Section
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={newSubject.class_id} 
                onChange={(e) => setNewSubject({ ...newSubject, class_id: e.target.value })}
              >
                <option value="">— Select Primary Class —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          {newSubject.class_id && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Additional Joint Sections (Combined Lectures)
              </label>
              <div className="flex flex-wrap gap-1.5 mt-1">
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
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '} {c.name}
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Select other sections that attend this joint lecture simultaneously.
              </p>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Lead Faculty Instructor
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={newSubject.teacher_id} 
                onChange={(e) => {
                  const leadId = e.target.value
                  const filteredCoTeachers = (newSubject.co_teacher_ids || []).filter(id => id !== leadId)
                  setNewSubject({ ...newSubject, teacher_id: leadId, co_teacher_ids: filteredCoTeachers })
                }}
              >
                <option value="">— Select Faculty Instructor —</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          {newSubject.teacher_id && teachers.filter(t => t.id !== newSubject.teacher_id).length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Additional Co-Faculty / Lab Instructors (Optional)
              </label>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {teachers.filter(t => t.id !== newSubject.teacher_id).map((t) => {
                  const isSelected = newSubject.co_teacher_ids?.includes(t.id)
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        const current = newSubject.co_teacher_ids || []
                        const next = isSelected ? current.filter(id => id !== t.id) : [...current, t.id]
                        setNewSubject({ ...newSubject, co_teacher_ids: next })
                      }}
                      className={`px-2.5 py-1 rounded text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-secondary text-muted-foreground border-border hover:text-foreground'
                      }`}
                    >
                      {isSelected ? '✓ ' : '+ '} {t.name}
                    </button>
                  )
                })}
              </div>
              <p className="text-[11px] text-muted-foreground mt-1">
                Co-teachers can launch sessions, view registers, and manage attendance for this course.
              </p>
            </div>
          )}

          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!newSubject.name || !newSubject.code || !newSubject.class_id || !newSubject.teacher_id} 
              onClick={createSubject}
            >
              Create Subject
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
