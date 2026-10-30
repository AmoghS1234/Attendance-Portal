import { useState } from 'react'
import { Plus, Trash2, Search, GraduationCap, ChevronDown, Unlink, Loader2, Upload, FileSpreadsheet, Download, FileText, CheckCircle2, AlertTriangle, X, Pencil, Users } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useStudents } from '../hooks/useStudents'
import type { Student } from '../services/students'
import { parseStudentSpreadsheet, downloadSampleStudentSpreadsheet } from '../lib/excel'
import type { ParsedStudentResult } from '../lib/excel'

export default function Students() {
  const {
    user,
    loading,
    students,
    rawTotalCount,
    classes,
    subBatches,
    devices,
    searchQuery,
    setSearchQuery,
    selectedClassFilter,
    setSelectedClassFilter,
    selectedBatchFilter,
    setSelectedBatchFilter,
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newStudent,
    setNewStudent,
    createStudent,
    showEditModal,
    setShowEditModal,
    editingStudent,
    editStudentForm,
    setEditStudentForm,
    openEditModal,
    saveEditStudent,
    showCsvModal,
    setShowCsvModal,
    csvLoading,
    csvError,
    setCsvError,
    importStudentsBatch,
    deleteStudent,
    unlinkDevice,
    selectedUsns,
    toggleSelectStudent,
    toggleSelectAll,
    clearSelection,
    bulkAssignSection,
    bulkDeleteSelected,
    bulkLoading,
  } = useStudents()

  const [csvTargetClass, setCsvTargetClass] = useState('')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [parsedResult, setParsedResult] = useState<ParsedStudentResult | null>(null)
  const [isParsing, setIsParsing] = useState(false)

  // Sub-batches matching current class filter
  const availableBatchesForFilter = selectedClassFilter && selectedClassFilter !== 'UNASSIGNED'
    ? subBatches.filter(b => b.class_id === selectedClassFilter)
    : subBatches

  // Sub-batches for single student edit form
  const editFormBatches = editStudentForm.class_id
    ? subBatches.filter(b => b.class_id === editStudentForm.class_id)
    : []

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    setCsvError(null)
    setIsParsing(true)
    try {
      const res = await parseStudentSpreadsheet(file, csvTargetClass, classes, subBatches)
      setParsedResult(res)
    } catch (err: unknown) {
      setCsvError((err as Error).message || 'Failed to parse spreadsheet file')
      setParsedResult(null)
    } finally {
      setIsParsing(false)
    }
  }

  const handleTargetClassChange = async (targetClass: string) => {
    setCsvTargetClass(targetClass)
    if (!selectedFile) return
    setIsParsing(true)
    try {
      const res = await parseStudentSpreadsheet(selectedFile, targetClass, classes, subBatches)
      setParsedResult(res)
    } catch (err: unknown) {
      setCsvError((err as Error).message || 'Failed to update student section allocations')
    } finally {
      setIsParsing(false)
    }
  }

  const resetImportModal = () => {
    setCsvError(null)
    setSelectedFile(null)
    setParsedResult(null)
    setCsvTargetClass('')
  }

  const allVisibleUsns = students.map(s => s.usn)
  const isAllSelected = allVisibleUsns.length > 0 && allVisibleUsns.every(u => selectedUsns.includes(u))

  const columns: Column<Student>[] = [
    ...(user?.role === 'admin' ? [{
      header: (
        <div className="flex items-center">
          <input
            type="checkbox"
            checked={isAllSelected}
            onChange={() => toggleSelectAll(allVisibleUsns)}
            className="rounded border-input text-primary focus:ring-primary cursor-pointer w-4 h-4"
            title="Select all visible students"
          />
        </div>
      ),
      accessor: (s: Student) => (
        <div className="flex items-center" onClick={(e) => e.stopPropagation()}>
          <input
            type="checkbox"
            checked={selectedUsns.includes(s.usn)}
            onChange={() => toggleSelectStudent(s.usn)}
            className="rounded border-input text-primary focus:ring-primary cursor-pointer w-4 h-4"
          />
        </div>
      ),
      className: 'w-10 pl-4 pr-1',
    }] : []),
    { 
      header: 'USN', 
      accessor: (s) => <span className="font-mono text-xs font-bold text-primary">{s.usn}</span> 
    },
    { 
      header: 'Student Name', 
      accessor: (s) => <span className="font-bold text-foreground text-sm">{s.name}</span> 
    },
    { 
      header: 'Class / Section', 
      accessor: (s) => s.classes?.name ? (
        <span className="text-xs text-foreground font-bold bg-secondary px-2.5 py-0.5 rounded border border-border">
          {s.classes.name}
        </span>
      ) : (
        <Badge variant="warning" size="sm">Unassigned</Badge>
      ) 
    },
    { 
      header: 'Lab Sub-Batch', 
      accessor: (s) => s.sub_batches?.name ? (
        <Badge variant="default" size="sm">{s.sub_batches.name}</Badge>
      ) : (
        <span className="text-muted-foreground text-xs font-semibold">—</span>
      ) 
    },
    { 
      header: 'Device Binding', 
      accessor: (s) => {
        const device = devices.find(d => d.usn === s.usn)
        if (device) {
          if (user?.role === 'admin') {
            return (
              <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/30">
                {device.mac_address}
              </span>
            )
          }
          return <Badge variant="success" size="sm">Bound</Badge>
        }
        return <Badge variant="secondary" size="sm">Unbound</Badge>
      } 
    },
    { 
      header: '', 
      accessor: (s) => (
        <div className="flex items-center justify-end gap-1">
          {user?.role === 'admin' && (
            <button 
              onClick={() => openEditModal(s)} 
              title="Edit Student Profile & Section" 
              className="text-muted-foreground hover:text-primary transition-colors p-1.5 rounded hover:bg-primary/10"
            >
              <Pencil className="w-4 h-4" />
            </button>
          )}
          {user?.role === 'admin' && devices.find(d => d.usn === s.usn) && (
            <button 
              onClick={() => unlinkDevice(s.usn)} 
              title="Unlink Device" 
              className="text-muted-foreground hover:text-amber-500 transition-colors p-1.5 rounded hover:bg-amber-500/10"
            >
              <Unlink className="w-4 h-4" />
            </button>
          )}
          {user?.role === 'admin' && (
            <button 
              onClick={() => deleteStudent(s.usn)} 
              title="Delete Student" 
              className="text-muted-foreground hover:text-destructive transition-colors p-1.5 rounded hover:bg-destructive/10"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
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
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Student Directory</h1>
            <Badge variant="secondary" size="sm">{rawTotalCount} Total</Badge>
          </div>
          <p className="text-muted-foreground mt-1 text-sm">
            Manage student enrollment, section assignments, lab batches, and device hardware bindings
          </p>
        </div>
        
        {user?.role === 'admin' && (
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="outline"
              icon={<FileSpreadsheet className="w-4 h-4" />}
              onClick={() => {
                resetImportModal()
                setShowCsvModal(true)
              }}
            >
              Import Spreadsheet / CSV
            </Button>
            <Button
              variant="primary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => { setShowModal(true); setModalError(null); }}
            >
              Add Student
            </Button>
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by USN, name, batch..."
            className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          />
        </div>

        {/* Class Filter */}
        <div className="relative w-full sm:w-56">
          <select
            value={selectedClassFilter}
            onChange={(e) => {
              setSelectedClassFilter(e.target.value)
              // Reset batch filter if it doesn't belong to the newly selected class
              setSelectedBatchFilter('')
            }}
            className="w-full appearance-none pl-3 pr-8 py-2 bg-background border border-border rounded-lg text-foreground text-sm font-medium focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          >
            <option value="">All Classes / Sections</option>
            <option value="UNASSIGNED">Unassigned Students</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-2.5 pointer-events-none" />
        </div>

        {/* Lab Batch Filter */}
        <div className="relative w-full sm:w-52">
          <select
            value={selectedBatchFilter}
            onChange={(e) => setSelectedBatchFilter(e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 bg-background border border-border rounded-lg text-foreground text-sm font-medium focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          >
            <option value="">All Lab Batches</option>
            <option value="NO_BATCH">No Sub-Batch (Unassigned)</option>
            {availableBatchesForFilter.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} {!selectedClassFilter && b.classes?.name ? `(${b.classes.name})` : ''}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Bulk Management Bar (Visible when students are checked) */}
      {selectedUsns.length > 0 && user?.role === 'admin' && (
        <div className="bg-primary/10 border border-primary/25 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-xs text-primary flex items-center gap-1.5">
              <Users className="w-4 h-4" />
              {selectedUsns.length} {selectedUsns.length === 1 ? 'student' : 'students'} selected
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Quick Bulk Assign to Class */}
            <div className="relative">
              <select
                disabled={bulkLoading}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === '') return
                  bulkAssignSection(val === '__UNASSIGN__' ? null : val)
                  e.target.value = ''
                }}
                defaultValue=""
                className="appearance-none pl-3 pr-8 py-1.5 bg-background border border-primary/30 rounded-lg text-foreground text-xs font-medium focus:ring-2 focus:ring-primary cursor-pointer"
              >
                <option value="" disabled>Move to Section...</option>
                <option value="__UNASSIGN__">Mark Unassigned (Remove Section)</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>
                    Assign to {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-2 pointer-events-none" />
            </div>

            {/* Bulk Delete */}
            <Button
              variant="outline"
              size="sm"
              isLoading={bulkLoading}
              onClick={bulkDeleteSelected}
              className="text-destructive hover:bg-destructive/10 border-destructive/30 text-xs py-1.5"
            >
              <Trash2 className="w-3.5 h-3.5 mr-1" /> Delete Selected
            </Button>

            {/* Deselect All */}
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSelection}
              className="text-xs text-muted-foreground hover:text-foreground py-1.5"
            >
              Clear
            </Button>
          </div>
        </div>
      )}

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
        <DataTable data={students} columns={columns} keyExtractor={(s) => s.usn} emptyMessage="No students match the current filters" />
      </div>

      {/* Edit Student Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={
          <div className="flex items-center gap-2">
            <Pencil className="w-5 h-5 text-primary" />
            <span>Edit Student Profile</span>
          </div>
        }
        subtitle="Update student full name, section allocation, or lab sub-batch"
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              University Seat Number (USN)
            </label>
            <div className="px-3 py-2 bg-muted/60 border border-border rounded-lg text-foreground font-mono text-sm font-semibold select-all">
              {editingStudent?.usn}
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              USN is the primary institutional identifier.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Student Full Name *
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Aarav Sharma" 
              value={editStudentForm.name} 
              onChange={(e) => setEditStudentForm({ ...editStudentForm, name: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Class / Section
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={editStudentForm.class_id || ''} 
                onChange={(e) => setEditStudentForm({ ...editStudentForm, class_id: e.target.value, sub_batch_id: '' })}
              >
                <option value="">— Unassigned (No Section) —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
          </div>

          {editStudentForm.class_id && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Lab Sub-Batch (Optional)
              </label>
              <div className="relative">
                <select 
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                  value={editStudentForm.sub_batch_id || ''} 
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, sub_batch_id: e.target.value })}
                >
                  <option value="">— None (Entire Section) —</option>
                  {editFormBatches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
              </div>
            </div>
          )}

          {/* Device Binding Status */}
          {editingStudent && (
            <div className="bg-secondary/40 border border-border rounded-xl p-3.5 flex items-center justify-between">
              <div>
                <span className="text-xs font-semibold text-foreground block">Hardware Device Binding</span>
                {devices.find(d => d.usn === editingStudent.usn) ? (
                  <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
                    MAC: {devices.find(d => d.usn === editingStudent.usn)?.mac_address}
                  </span>
                ) : (
                  <span className="text-xs text-muted-foreground">No device bound yet</span>
                )}
              </div>
              {devices.find(d => d.usn === editingStudent.usn) && (
                <button
                  type="button"
                  onClick={() => unlinkDevice(editingStudent.usn)}
                  className="text-xs font-semibold text-amber-500 hover:text-amber-600 px-2.5 py-1 rounded border border-amber-500/30 hover:bg-amber-500/10 transition-colors"
                >
                  Unlink Device
                </button>
              )}
            </div>
          )}

          <div className="pt-3 flex gap-3 border-t border-border/60">
            <Button variant="outline" className="flex-1" onClick={() => setShowEditModal(false)}>
              Cancel
            </Button>
            <Button 
              variant="primary" 
              className="flex-1" 
              isLoading={modalLoading} 
              disabled={!editStudentForm.name.trim()} 
              onClick={saveEditStudent}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Single Student Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" /> Enroll Student</div>}
        subtitle="Add a student record. Class section and lab sub-batch are completely optional."
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              University Seat Number (USN) *
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm font-mono uppercase" 
              placeholder="e.g. 1RV22CS001" 
              value={newStudent.usn} 
              onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Student Full Name *
            </label>
            <input 
              className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary text-sm" 
              placeholder="e.g. Aarav Sharma" 
              value={newStudent.name} 
              onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })} 
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Class / Section (Optional)
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={newStudent.class_id || ''} 
                onChange={(e) => setNewStudent({ ...newStudent, class_id: e.target.value, sub_batch_id: '' })}
              >
                <option value="">— Unassigned (Assign Later) —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              You can leave this unassigned if you haven't assigned this student to a section yet.
            </p>
          </div>

          {newStudent.class_id && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Lab Sub-Batch (Optional)
              </label>
              <div className="relative">
                <select 
                  className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                  value={newStudent.sub_batch_id || ''} 
                  onChange={(e) => setNewStudent({ ...newStudent, sub_batch_id: e.target.value })}
                >
                  <option value="">— Entire Section (No Specific Sub-Batch) —</option>
                  {subBatches.filter(b => b.class_id === newStudent.class_id).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
              </div>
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
              disabled={!newStudent.usn.trim() || !newStudent.name.trim()} 
              onClick={createStudent}
            >
              Enroll Student
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bulk Spreadsheet / CSV Import Modal */}
      <Modal
        isOpen={showCsvModal}
        onClose={() => setShowCsvModal(false)}
        title={
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <span>Bulk Import Students (Excel / CSV)</span>
          </div>
        }
        subtitle="Upload an Excel spreadsheet (.xlsx, .xls) or CSV roster. Section and batch assignments are completely optional."
        maxWidth="xl"
        error={csvError}
      >
        <div className="space-y-4">
          {/* Target Section Assignment (Optional) */}
          <div className="bg-secondary/30 border border-border/80 rounded-xl p-4 space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-foreground">
              Class / Section Assignment (Optional)
            </label>
            <div className="relative">
              <select
                value={csvTargetClass}
                onChange={(e) => handleTargetClassChange(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm"
              >
                <option value="">— Unassigned (Do not assign section right now) —</option>
                <option value="__FILE__">Auto-detect from file's "Class" / "Section" column</option>
                <optgroup label="Or enroll all students in:">
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
            <p className="text-[11px] text-muted-foreground">
              {csvTargetClass === '' && "Students will be imported into the directory without any class. You can assign them anytime later."}
              {csvTargetClass === '__FILE__' && "Each row will be assigned according to the 'Class' or 'Section' column in your spreadsheet."}
              {csvTargetClass !== '' && csvTargetClass !== '__FILE__' && "All students in this upload will be enrolled directly into this section."}
            </p>
          </div>

          {/* Upload Area */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select Roster Spreadsheet (.xlsx, .xls, .csv)
              </label>
              <div className="flex items-center gap-2 text-[11px]">
                <span className="text-muted-foreground">Sample templates:</span>
                <button
                  type="button"
                  onClick={() => downloadSampleStudentSpreadsheet('xlsx')}
                  className="font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> Excel (.xlsx)
                </button>
                <span className="text-muted-foreground">|</span>
                <button
                  type="button"
                  onClick={() => downloadSampleStudentSpreadsheet('csv')}
                  className="font-semibold text-primary hover:underline flex items-center gap-1"
                >
                  <Download className="w-3 h-3" /> CSV
                </button>
              </div>
            </div>

            {!selectedFile ? (
              <label className="border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-secondary/20 group">
                <Upload className="w-8 h-8 text-muted-foreground group-hover:text-primary transition-colors mb-2" />
                <span className="text-sm font-semibold text-foreground">
                  Click to select or drag &amp; drop file
                </span>
                <span className="text-xs text-muted-foreground mt-1">
                  Supports Excel (.xlsx, .xls) and CSV. Columns: USN, Name, Class (optional), Batch (optional)
                </span>
                <input
                  type="file"
                  accept=".csv, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            ) : (
              <div className="flex items-center justify-between p-3 rounded-xl border border-primary/30 bg-primary/5">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-lg bg-primary/10 text-primary">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-sm font-semibold text-foreground block">{selectedFile.name}</span>
                    <span className="text-[11px] text-muted-foreground">
                      {(selectedFile.size / 1024).toFixed(1)} KB · {isParsing ? 'Parsing...' : `${parsedResult?.validStudents.length || 0} students ready`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={resetImportModal}
                  className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  title="Remove file"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Live Preview Section */}
          {parsedResult && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Roster Preview ({parsedResult.validStudents.length} of {parsedResult.totalRows} valid)</span>
                </div>
                {parsedResult.errors.length > 0 && (
                  <span className="text-xs font-medium text-amber-500 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> {parsedResult.errors.length} skipped
                  </span>
                )}
              </div>

              {/* Preview Table Container */}
              <div className="border border-border rounded-xl overflow-hidden max-h-48 overflow-y-auto bg-card text-xs">
                <table className="w-full text-left">
                  <thead className="bg-muted text-[11px] font-semibold text-muted-foreground uppercase sticky top-0">
                    <tr>
                      <th className="px-3 py-2">USN</th>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">Assigned Section</th>
                      <th className="px-3 py-2">Sub-Batch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {parsedResult.previewRows.slice(0, 10).map((row, i) => (
                      <tr key={i} className={row.isValid ? "hover:bg-muted/40" : "bg-destructive/5 text-destructive"}>
                        <td className="px-3 py-2 font-mono font-semibold">{row.usn}</td>
                        <td className="px-3 py-2 font-medium">{row.name}</td>
                        <td className="px-3 py-2">
                          {row.className ? (
                            <span className="font-semibold text-foreground bg-secondary px-1.5 py-0.5 rounded text-[11px]">
                              {row.className}
                            </span>
                          ) : (
                            <span className="text-muted-foreground italic text-[11px]">Unassigned</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {row.subBatchName ? (
                            <Badge variant="default" size="sm">{row.subBatchName}</Badge>
                          ) : (
                            <span className="text-muted-foreground text-[11px]">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {parsedResult.previewRows.length > 10 && (
                <p className="text-[11px] text-muted-foreground text-center italic">
                  Showing first 10 students of {parsedResult.previewRows.length} total.
                </p>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-3 flex gap-3 border-t border-border/60">
            <Button variant="outline" className="flex-1" onClick={() => setShowCsvModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              isLoading={csvLoading || isParsing}
              disabled={!parsedResult || parsedResult.validStudents.length === 0}
              onClick={() => {
                if (parsedResult) {
                  importStudentsBatch(parsedResult.validStudents)
                }
              }}
            >
              {parsedResult && parsedResult.validStudents.length > 0
                ? `Enroll ${parsedResult.validStudents.length} Students`
                : 'Upload & Enroll'}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
