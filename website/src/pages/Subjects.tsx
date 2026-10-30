import { useState } from 'react'
import { Plus, Trash2, Search, BookOpen, ChevronDown, Loader2, Pencil, Check } from 'lucide-react'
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
    editingSubject,
    openCreateModal,
    openEditModal,
    modalLoading,
    modalError,
    newSubject,
    setNewSubject,
    saveSubject,
    deleteSubject
  } = useSubjects()

  const [classFilter, setClassFilter] = useState('')

  const selectedClassIds = newSubject.class_ids && newSubject.class_ids.length > 0
    ? newSubject.class_ids
    : (newSubject.class_id ? [newSubject.class_id, ...(newSubject.additional_class_ids || [])] : [])

  const filteredClasses = classes.filter(c => 
    !classFilter.trim() || c.name.toLowerCase().includes(classFilter.toLowerCase().trim())
  )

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
      accessor: (s) => <span className="font-bold text-foreground text-sm">{s.name}</span> 
    },
    { 
      header: 'Enrolled Classes', 
      accessor: (s) => {
        const scNames = s.subject_classes?.map((sc) => sc.classes?.name).filter(Boolean) as string[] || []
        const primary = s.classes?.name ? [s.classes.name] : []
        const allNames = Array.from(new Set([...primary, ...scNames]))
        const isJoint = allNames.length > 1

        return (
          <div className="flex flex-wrap items-center gap-1.5">
            {allNames.map((name, i) => (
              <Badge key={i} variant={isJoint ? "primary" : "secondary"} size="sm">
                {name}
              </Badge>
            ))}
            {isJoint && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/15 border border-primary/25 px-1.5 py-0.5 rounded">
                Joint ({allNames.length})
              </span>
            )}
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
            <span className="text-sm font-semibold text-foreground block">{s.users?.name || '—'}</span>
            {coTeachers.length > 0 && (
              <span className="text-xs text-muted-foreground font-medium block">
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
        <div className="flex items-center justify-end gap-1">
          <button 
            onClick={() => openEditModal(s)} 
            className="text-muted-foreground hover:text-primary transition-colors p-1.5 rounded hover:bg-primary/10"
            title="Edit Course & Sections"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button 
            onClick={() => deleteSubject(s.id)} 
            className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10"
            title="Delete Course"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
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
            onClick={openCreateModal}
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

      {/* Create / Edit Subject Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary" />
            <span>{editingSubject ? 'Edit Academic Course' : 'Create Academic Subject'}</span>
          </div>
        }
        subtitle={
          editingSubject
            ? 'Update course details, enrolled sections, or faculty assignments'
            : 'Configure course code, section enrollment (single or joint batches), and instructor assignments'
        }
        maxWidth="xl"
        error={modalError}
      >
        <div className="space-y-5">
          {/* 1. Course Code & Title Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Course Code *
              </label>
              <input 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm font-mono uppercase" 
                placeholder="e.g. 21CS51 / CS301" 
                maxLength={12} 
                value={newSubject.code} 
                onChange={(e) => setNewSubject({ ...newSubject, code: e.target.value.toUpperCase() })} 
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Course Title *
              </label>
              <input 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
                placeholder="e.g. Database Management Systems" 
                value={newSubject.name} 
                onChange={(e) => setNewSubject({ ...newSubject, name: e.target.value })} 
              />
            </div>
          </div>

          {/* 2. Interactive Enrolled Classes & Sections */}
          <div className="bg-secondary/30 border border-border/80 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-foreground">
                  Enrolled Classes &amp; Sections *
                </label>
                <p className="text-[11px] text-muted-foreground">
                  Click to select sections attending this course. Pick multiple for joint combined lectures.
                </p>
              </div>

              {selectedClassIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setNewSubject({ ...newSubject, class_ids: [], class_id: '', additional_class_ids: [] })}
                  className="text-xs text-muted-foreground hover:text-destructive transition-colors font-medium self-start sm:self-auto"
                >
                  Clear Selection
                </button>
              )}
            </div>

            {/* Quick Filter if many classes */}
            {classes.length > 6 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={classFilter}
                  onChange={(e) => setClassFilter(e.target.value)}
                  placeholder="Filter sections (e.g. 5A)..."
                  className="w-full pl-8 pr-3 py-1.5 bg-background border border-input rounded-md text-xs text-foreground placeholder:text-muted-foreground/60 focus:ring-1 focus:ring-primary"
                />
              </div>
            )}

            {/* Section Checkbox Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {filteredClasses.map((c) => {
                const isSelected = selectedClassIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const next = isSelected
                        ? selectedClassIds.filter(id => id !== c.id)
                        : [...selectedClassIds, c.id]
                      setNewSubject({
                        ...newSubject,
                        class_ids: next,
                        class_id: next[0] || '',
                        additional_class_ids: next.slice(1)
                      })
                    }}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-semibold flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary/15 border-primary text-foreground shadow-xs'
                        : 'bg-background border-border text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                        isSelected 
                          ? 'bg-primary border-primary text-primary-foreground' 
                          : 'border-muted-foreground/40 bg-card'
                      }`}>
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <span className="font-bold">{c.name}</span>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Live Combined Roster Status Banner */}
            {(() => {
              const selectedNames = selectedClassIds.map(id => classes.find(c => c.id === id)?.name).filter(Boolean)
              if (selectedNames.length === 0) {
                return (
                  <p className="text-xs text-amber-500/90 font-medium">
                    ⚠️ No class selected. Please click at least one section above.
                  </p>
                )
              }
              if (selectedNames.length === 1) {
                return (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-background border border-border text-xs">
                    <Badge variant="outline" size="sm">Single Section</Badge>
                    <span className="text-muted-foreground">Enrolled Roster:</span>
                    <span className="font-semibold text-foreground">{selectedNames[0]}</span>
                  </div>
                )
              }
              return (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-primary/10 border border-primary/20 text-xs">
                  <Badge variant="primary" size="sm">Joint Lecture ({selectedNames.length})</Badge>
                  <span className="text-foreground font-medium">Combined Roster:</span>
                  <span className="font-mono font-bold text-primary">{selectedNames.join(' + ')}</span>
                  <span className="text-muted-foreground text-[11px]">({selectedNames.length} sections enrolled together)</span>
                </div>
              )
            })()}
          </div>

          {/* 3. Faculty Instruction */}
          <div className="bg-secondary/30 border border-border/80 rounded-xl p-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Lead Faculty Instructor *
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
                  <option value="">— Select Lead Faculty Instructor —</option>
                  {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
              </div>
            </div>

            {/* Co-Teachers / Lab Instructors */}
            {newSubject.teacher_id && teachers.filter(t => t.id !== newSubject.teacher_id).length > 0 && (
              <div className="pt-2 border-t border-border/60">
                <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                  Additional Co-Instructors / Lab Faculty (Optional)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {teachers.filter(t => t.id !== newSubject.teacher_id).map((t) => {
                    const isSelected = newSubject.co_teacher_ids?.includes(t.id)
                    return (
                      <div
                        key={t.id}
                        onClick={() => {
                          const current = newSubject.co_teacher_ids || []
                          const next = isSelected ? current.filter(id => id !== t.id) : [...current, t.id]
                          setNewSubject({ ...newSubject, co_teacher_ids: next })
                        }}
                        className={`p-2 rounded-lg border text-xs font-medium cursor-pointer transition-all flex items-center gap-2 ${
                          isSelected
                            ? 'bg-primary/10 border-primary text-foreground'
                            : 'bg-background border-border text-muted-foreground hover:bg-muted/50 hover:text-foreground'
                        }`}
                      >
                        <input 
                          type="checkbox" 
                          checked={isSelected}
                          readOnly
                          className="rounded border-border text-primary focus:ring-primary cursor-pointer"
                        />
                        <span className="truncate">{t.name}</span>
                      </div>
                    )
                  })}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1.5">
                  Co-teachers can launch live attendance sessions, edit registers, and inspect records.
                </p>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-border/60">
            <Button variant="outline" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              isLoading={modalLoading} 
              disabled={!newSubject.name.trim() || !newSubject.code.trim() || selectedClassIds.length === 0 || !newSubject.teacher_id} 
              onClick={saveSubject}
            >
              {editingSubject ? 'Save Changes' : 'Create Subject'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
