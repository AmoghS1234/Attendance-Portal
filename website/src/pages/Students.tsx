import { useState } from 'react'
import { Plus, Trash2, Search, GraduationCap, ChevronDown, Unlink, Loader2, Upload, FileSpreadsheet, Download } from 'lucide-react'
import DataTable from '../components/DataTable'
import type { Column } from '../components/DataTable'
import Modal from '../components/Modal'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { useStudents } from '../hooks/useStudents'
import type { Student } from '../services/students'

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
    showModal,
    setShowModal,
    modalLoading,
    modalError,
    setModalError,
    newStudent,
    setNewStudent,
    createStudent,
    showCsvModal,
    setShowCsvModal,
    csvLoading,
    csvError,
    setCsvError,
    importCsv,
    deleteStudent,
    unlinkDevice,
  } = useStudents()

  const [csvTargetClass, setCsvTargetClass] = useState('')
  const [csvFileContent, setCsvFileContent] = useState('')
  const [csvFileName, setCsvFileName] = useState('')

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCsvFileName(file.name)
    const reader = new FileReader()
    reader.onload = (event) => {
      const text = event.target?.result as string
      setCsvFileContent(text || '')
    }
    reader.readAsText(file)
  }

  const downloadSampleCsv = () => {
    const sample = "USN,Name,Batch\n1RV22CS001,Aarav Sharma,Batch A1\n1RV22CS002,Diya Patel,Batch A1\n1RV22CS003,Karthik Reddy,Batch A2\n1RV22CS004,Ananya Gupta,Batch A2"
    const blob = new Blob([sample], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = "sample_students_import.csv"
    a.click()
    URL.revokeObjectURL(url)
  }

  const columns: Column<Student>[] = [
    { 
      header: 'USN', 
      accessor: (s) => <span className="font-mono text-xs font-semibold text-primary">{s.usn}</span> 
    },
    { 
      header: 'Student Name', 
      accessor: (s) => <span className="font-medium text-foreground text-sm">{s.name}</span> 
    },
    { 
      header: 'Class / Section', 
      accessor: (s) => s.classes?.name ? (
        <span className="text-xs text-muted-foreground font-medium">{s.classes.name}</span>
      ) : (
        <Badge variant="warning" size="sm">Unassigned</Badge>
      ) 
    },
    { 
      header: 'Lab Sub-Batch', 
      accessor: (s) => s.sub_batches?.name ? (
        <Badge variant="default" size="sm">{s.sub_batches.name}</Badge>
      ) : (
        <span className="text-muted-foreground text-xs">—</span>
      ) 
    },
    { 
      header: 'Device Binding', 
      accessor: (s) => {
        const device = devices.find(d => d.usn === s.usn)
        if (device) {
          if (user?.role === 'admin') {
            return (
              <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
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
                setCsvError(null)
                setCsvFileContent('')
                setCsvFileName('')
                setCsvTargetClass(classes[0]?.id || '')
                setShowCsvModal(true)
              }}
            >
              Import CSV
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
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by USN, name, batch..."
            className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-lg text-foreground placeholder:text-muted-foreground/60 text-sm focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          />
        </div>

        <div className="relative w-full sm:w-60">
          <select
            value={selectedClassFilter}
            onChange={(e) => setSelectedClassFilter(e.target.value)}
            className="w-full appearance-none pl-3 pr-8 py-2 bg-background border border-border rounded-lg text-foreground text-sm font-medium focus:ring-2 focus:ring-primary focus:border-primary transition-colors"
          >
            <option value="">All Classes / Sections</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-2.5 pointer-events-none" />
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-xs">
        <DataTable data={students} columns={columns} keyExtractor={(s) => s.usn} emptyMessage="No students match the current filters" />
      </div>

      {/* Add Single Student Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={<div className="flex items-center gap-2"><GraduationCap className="w-5 h-5 text-primary" /> Enroll Student</div>}
        error={modalError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              University Seat Number (USN)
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
              Student Full Name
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
              Assign Class / Section
            </label>
            <div className="relative">
              <select 
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm" 
                value={newStudent.class_id || ''} 
                onChange={(e) => setNewStudent({ ...newStudent, class_id: e.target.value, sub_batch_id: '' })}
              >
                <option value="">— Select Class —</option>
                {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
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
                  <option value="">— Entire Class (No Sub-Batch) —</option>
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
              disabled={!newStudent.usn || !newStudent.name} 
              onClick={createStudent}
            >
              Enroll Student
            </Button>
          </div>
        </div>
      </Modal>

      {/* Bulk CSV Import Modal */}
      <Modal
        isOpen={showCsvModal}
        onClose={() => setShowCsvModal(false)}
        title={
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            <span>Bulk Import Students from CSV</span>
          </div>
        }
        subtitle="Upload a roster CSV to quickly enroll students into a section"
        maxWidth="lg"
        error={csvError}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Target Class / Section
            </label>
            <div className="relative">
              <select
                value={csvTargetClass}
                onChange={(e) => setCsvTargetClass(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-input rounded-lg text-foreground focus:ring-2 focus:ring-primary appearance-none pr-8 text-sm"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-2.5 pointer-events-none" />
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">
              All students in the CSV will be enrolled into this class.
            </p>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Select CSV File
              </label>
              <button
                type="button"
                onClick={downloadSampleCsv}
                className="text-[11px] font-semibold text-primary hover:underline flex items-center gap-1"
              >
                <Download className="w-3 h-3" /> Download Sample
              </button>
            </div>

            <label className="border-2 border-dashed border-border hover:border-primary/50 rounded-xl p-6 flex flex-col items-center justify-center cursor-pointer transition-colors bg-secondary/20">
              <Upload className="w-8 h-8 text-muted-foreground mb-2" />
              <span className="text-sm font-medium text-foreground">
                {csvFileName ? csvFileName : 'Click to select CSV file'}
              </span>
              <span className="text-xs text-muted-foreground mt-1">
                Columns: USN, Name, Batch (Optional)
              </span>
              <input
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileUpload}
              />
            </label>
          </div>

          {csvFileContent && (
            <div className="bg-secondary/40 border border-border rounded-lg p-3 max-h-32 overflow-y-auto font-mono text-[11px] text-muted-foreground">
              {csvFileContent.split('\n').slice(0, 5).map((l, i) => (
                <div key={i}>{l}</div>
              ))}
              {csvFileContent.split('\n').length > 5 && (
                <div className="text-primary italic mt-1">
                  ...and {csvFileContent.split('\n').length - 5} more lines
                </div>
              )}
            </div>
          )}

          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowCsvModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              isLoading={csvLoading}
              disabled={!csvFileContent || !csvTargetClass}
              onClick={() => importCsv(csvTargetClass, csvFileContent)}
            >
              Upload &amp; Enroll
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
