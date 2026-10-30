import { useState } from 'react'
import { 
  BookOpen, Download, Printer, ChevronDown, Loader2, Pencil, PencilOff, 
  Trash2, Search, X, Plus, Users, Calendar, TrendingUp, AlertTriangle
} from 'lucide-react'
import { useAttendanceBook } from '../hooks/useAttendanceBook'
import { Button } from '../components/ui/Button'
import Modal from '../components/Modal'

export default function AttendanceBook() {
  const {
    loading,
    matrixLoading,
    subjects,
    selectedSubject,
    setSelectedSubject,
    currentSubject,
    matrix,
    editMode,
    setEditMode,
    showDefaultersOnly,
    setShowDefaultersOnly,
    defaultersCount,
    classAverage,
    searchQuery,
    setSearchQuery,
    selectedBatchFilter,
    setSelectedBatchFilter,
    availableBatches,
    displayedStudents,
    studentStats,
    toggling,
    toggleAttendance,
    deleteSession,
    exportExcel,
    printRegister,
    sessionTotals,
    recordSession
  } = useAttendanceBook()

  // Quick Record Session Modal State
  const [showRecordModal, setShowRecordModal] = useState(false)
  const [recordBatchId, setRecordBatchId] = useState('')
  const [recordDate, setRecordDate] = useState('')
  const [recordLoading, setRecordLoading] = useState(false)

  const formatSubjectClass = (sub?: typeof currentSubject) => {
    if (!sub) return '—'
    const scNames = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) as string[] || []
    const all = sub.classes?.name ? [sub.classes.name, ...scNames] : scNames
    const unique = Array.from(new Set(all))
    return unique.length > 0 ? unique.join(' + ') : '—'
  }

  const handleRecordSessionSubmit = async () => {
    setRecordLoading(true)
    await recordSession(recordBatchId || null, recordDate || undefined)
    setRecordLoading(false)
    setShowRecordModal(false)
    setRecordBatchId('')
    setRecordDate('')
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  )

  const totalStudents = studentStats.length
  const totalSessions = matrix?.sessions.length || 0

  return (
    <div className="space-y-6 page-enter">
      {/* Printable Institutional Header (Hidden on screen, visible during window.print()) */}
      <div className="hidden print:block mb-4 border-b-2 border-black pb-3 text-black">
        <div className="text-center">
          <h1 className="text-lg font-bold tracking-tight uppercase">Departmental Attendance &amp; Academic Record</h1>
          <h2 className="text-xs font-semibold text-gray-800 mt-0.5">
            Official Course Attendance Register {showDefaultersOnly ? '· Attendance Shortage Notice (< 75%)' : ''}
          </h2>
        </div>
        <div className="grid grid-cols-2 text-[8.5pt] mt-3 gap-2 border border-black p-2.5 rounded bg-gray-50/50">
          <div className="space-y-0.5">
            <p><span className="font-bold">Course Code:</span> {currentSubject?.code || '—'}</p>
            <p><span className="font-bold">Course Title:</span> {currentSubject?.name || '—'}</p>
            <p><span className="font-bold">Class / Section:</span> {formatSubjectClass(currentSubject)}</p>
            {selectedBatchFilter !== 'ALL' && (
              <p><span className="font-bold">Batch Scope:</span> {
                selectedBatchFilter === 'NO_BATCH' 
                  ? 'Unassigned Batch Students' 
                  : (availableBatches.find(b => b.id === selectedBatchFilter)?.name || selectedBatchFilter)
              }</p>
            )}
          </div>
          <div className="text-right space-y-0.5">
            <p><span className="font-bold">Total Sessions Recorded:</span> {totalSessions}</p>
            <p><span className="font-bold">Students Listed:</span> {displayedStudents.length} of {totalStudents} enrolled</p>
            <p><span className="font-bold">Generated Date:</span> {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
            {showDefaultersOnly && (
              <p className="font-bold text-rose-800">Criteria: Attendance &lt; 75% Shortage Watchlist</p>
            )}
          </div>
        </div>
      </div>

      {/* Screen Command Bar */}
      <div className="print:hidden flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center text-primary card-depth shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                Attendance Register
              </h1>
              {currentSubject && (
                <span className="font-mono text-xs font-bold text-primary px-2 py-0.5 rounded-md bg-secondary border border-border">
                  {currentSubject.code}
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">
              {currentSubject ? (
                <span>{currentSubject.name} &bull; <span className="font-medium text-foreground">{formatSubjectClass(currentSubject)}</span></span>
              ) : 'Select an academic course to inspect register'}
            </p>
          </div>
        </div>

        {/* Unified Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Subject Dropdown */}
          <div className="relative">
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              className="appearance-none pl-3 pr-8 py-2 bg-card border border-border rounded-lg text-foreground text-xs font-semibold focus:ring-2 focus:ring-primary min-w-[220px] card-depth cursor-pointer hover:border-foreground/30 transition-colors"
            >
              {subjects.map(s => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name} ({formatSubjectClass(s)})
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Quick Record Session */}
          <Button
            variant="primary"
            size="sm"
            icon={<Plus className="w-3.5 h-3.5" />}
            onClick={() => setShowRecordModal(true)}
            className="text-xs py-2 font-semibold shadow-xs"
          >
            Log Class
          </Button>

          {/* Edit Attendance Toggle */}
          <button
            onClick={() => setEditMode(!editMode)}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all border cursor-pointer card-depth ${
              editMode 
                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/40 ring-1 ring-amber-500/20' 
                : 'bg-card text-foreground border-border hover:bg-secondary hover:border-foreground/30'
            }`}
          >
            {editMode ? <PencilOff className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
            {editMode ? 'Exit Edit' : 'Edit Attendance'}
          </button>

          {/* Export Excel */}
          <Button
            variant="secondary"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={exportExcel}
            disabled={!matrix || totalSessions === 0}
            className="text-xs py-2 card-depth"
          >
            Excel
          </Button>

          {/* Print Register */}
          <Button
            variant="secondary"
            size="sm"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={printRegister}
            disabled={!matrix || totalSessions === 0}
            className="text-xs py-2 card-depth"
          >
            Print
          </Button>
        </div>
      </div>

      {/* 4 Executive Metric Tiles */}
      {matrix && (
        <div className="print:hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. Enrolled Roster */}
          <div className="bg-card border border-border rounded-xl p-4 card-depth flex flex-col justify-between hover:border-border/80 transition-colors">
            <div className="flex items-start justify-between">
              <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
                Enrolled Roster
              </span>
              <div className="w-7 h-7 rounded-lg bg-secondary border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5">
              <span className="text-2xl font-bold font-mono text-foreground tracking-tight">
                {totalStudents}
              </span>
              <p className="text-xs text-muted-foreground mt-0.5 truncate" title={formatSubjectClass(currentSubject)}>
                {formatSubjectClass(currentSubject)}
              </p>
            </div>
          </div>

          {/* 2. Sessions Recorded */}
          <div className="bg-card border border-border rounded-xl p-4 card-depth flex flex-col justify-between hover:border-border/80 transition-colors">
            <div className="flex items-start justify-between">
              <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
                Sessions Recorded
              </span>
              <div className="w-7 h-7 rounded-lg bg-secondary border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5">
              <span className="text-2xl font-bold font-mono text-foreground tracking-tight">
                {totalSessions}
              </span>
              <p className="text-xs text-muted-foreground mt-0.5">
                {totalSessions === 0 ? 'No sessions conducted yet' : `${totalSessions} classes & practicals`}
              </p>
            </div>
          </div>

          {/* 3. Class Average Attendance */}
          <div className="bg-card border border-border rounded-xl p-4 card-depth flex flex-col justify-between hover:border-border/80 transition-colors">
            <div className="flex items-start justify-between">
              <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
                Class Average
              </span>
              <div className="w-7 h-7 rounded-lg bg-secondary border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
                <TrendingUp className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5">
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold font-mono text-foreground tracking-tight">
                  {classAverage !== null ? `${classAverage}%` : '—'}
                </span>
                {classAverage !== null && (
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${
                    classAverage >= 85 
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' 
                      : classAverage >= 75 
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30' 
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                  }`}>
                    {classAverage >= 75 ? 'Meets req.' : 'Below 75%'}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {classAverage !== null ? 'Institutional threshold: 75%' : 'Awaiting first session'}
              </p>
            </div>
          </div>

          {/* 4. Shortage Watchlist */}
          <div className={`bg-card border rounded-xl p-4 card-depth flex flex-col justify-between transition-colors ${
            defaultersCount > 0 && totalSessions > 0 ? 'border-rose-500/40 dark:border-rose-500/30' : 'border-border'
          }`}>
            <div className="flex items-start justify-between">
              <span className="text-[11px] uppercase font-bold tracking-wider text-muted-foreground">
                Shortage Watchlist
              </span>
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                defaultersCount > 0 && totalSessions > 0 ? 'bg-rose-500/10 text-rose-500 border border-rose-500/30' : 'bg-secondary text-muted-foreground border border-border/80'
              }`}>
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="mt-2.5">
              <div className="flex items-baseline gap-2">
                <span className={`text-2xl font-bold font-mono tracking-tight ${defaultersCount > 0 && totalSessions > 0 ? 'text-rose-500' : 'text-foreground'}`}>
                  {defaultersCount}
                </span>
                <span className="text-xs text-muted-foreground">
                  {totalSessions === 0 ? 'Pending sessions' : 'Students < 75%'}
                </span>
              </div>
              {defaultersCount > 0 && totalSessions > 0 ? (
                <button
                  onClick={() => setShowDefaultersOnly(!showDefaultersOnly)}
                  className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-semibold hover:underline text-left cursor-pointer block"
                >
                  {showDefaultersOnly ? 'Show all students' : 'Filter shortage roster →'}
                </button>
              ) : (
                <p className="text-xs text-muted-foreground mt-0.5">All enrolled students compliant</p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Primary Register Ledger Card */}
      <div className="bg-card border border-border rounded-xl card-depth overflow-hidden print:border-none print:shadow-none print:bg-white print:overflow-visible">
        {/* Card Header Toolbar (Search, Batch, Shortage Toggle, Legend) */}
        {matrix && (
          <div className="print:hidden p-4 border-b border-border bg-card/80 backdrop-blur-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input & Batch Filter */}
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by student name or USN..."
                  className="w-full pl-8 pr-8 py-1.5 bg-background border border-input rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary shadow-2xs"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="p-1 rounded text-muted-foreground hover:text-foreground absolute right-2 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Lab Batch Filter (if batches exist) */}
              {availableBatches.length > 0 && (
                <div className="relative">
                  <select
                    value={selectedBatchFilter}
                    onChange={(e) => setSelectedBatchFilter(e.target.value)}
                    className="appearance-none pl-3 pr-8 py-1.5 bg-background border border-input rounded-lg text-xs font-semibold text-foreground focus:ring-2 focus:ring-primary shadow-2xs cursor-pointer"
                  >
                    <option value="ALL">All Batches ({totalStudents})</option>
                    {availableBatches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                    <option value="NO_BATCH">Unassigned to Batch</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}
            </div>

            {/* Quick Segmented Filters & Compact Legend */}
            <div className="flex flex-wrap items-center gap-3">
              {/* All / Defaulters Pill Selector */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-secondary border border-border text-xs">
                <button
                  onClick={() => setShowDefaultersOnly(false)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    !showDefaultersOnly
                      ? 'bg-card text-foreground shadow-xs border border-border/80'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  All ({totalStudents})
                </button>
                <button
                  onClick={() => setShowDefaultersOnly(true)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    showDefaultersOnly
                      ? 'bg-rose-500 text-white shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Shortage ({defaultersCount})
                </button>
              </div>

              <div className="hidden sm:block h-4 w-px bg-border" />

              {/* Attendance Status Legend */}
              <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-5 h-5 rounded font-mono font-extrabold text-[10px] flex items-center justify-center bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30">P</span>
                  <span>Present</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <span className="w-5 h-5 rounded font-mono font-extrabold text-[10px] flex items-center justify-center bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30">A</span>
                  <span>Absent</span>
                </span>
              </div>

              <div className="hidden sm:block h-4 w-px bg-border" />

              {/* Compact Visual Thresholds */}
              <div className="flex items-center gap-2.5 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  <span>&ge;85%</span>
                </span>
                <span className="inline-flex items-center gap-1 font-medium">
                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                  <span>75–84%</span>
                </span>
                <span className="inline-flex items-center gap-1 font-medium">
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  <span>&lt;75%</span>
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Matrix Table / State Container */}
        {matrixLoading ? (
          <div className="p-16 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
            <p className="text-sm font-semibold text-foreground">Loading Attendance Register...</p>
            <p className="text-xs text-muted-foreground mt-0.5">Calculating session enrollments and attendance records</p>
          </div>
        ) : !matrix || totalSessions === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-xl bg-secondary border border-border flex items-center justify-center mx-auto text-muted-foreground/60">
              <BookOpen className="w-6 h-6" />
            </div>
            <div className="max-w-sm mx-auto">
              <p className="text-foreground text-sm font-bold">No sessions recorded yet for this course</p>
              <p className="text-muted-foreground text-xs mt-1">
                Sessions can be captured automatically via RFID appliance, or you can log completed classes manually.
              </p>
            </div>
            <div className="pt-2">
              <Button
                variant="primary"
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => setShowRecordModal(true)}
                className="font-semibold text-xs py-2 px-4 shadow-xs"
              >
                Log First Class Session
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col">
            {editMode && (
              <div className="print:hidden px-4 py-2 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 font-semibold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Pencil className="w-3.5 h-3.5 shrink-0 text-amber-500" />
                  <span>
                    <strong>Edit Mode Active:</strong> Click any cell to toggle Present / Absent. Click the trash icon in a session column to delete.
                  </span>
                </div>
                <button
                  onClick={() => setEditMode(false)}
                  className="text-xs font-bold underline hover:opacity-80 cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}

            <div className="max-h-[72vh] print:max-h-none overflow-auto print:overflow-visible relative print:static custom-scrollbar">
              <table className="w-full text-xs border-collapse print:text-[8pt] attendance-print-table">
              <thead className="sticky top-0 z-30 print:static print:table-header-group">
                <tr className="border-b border-border bg-card/95 backdrop-blur-md print:bg-gray-100 print:text-black print:border-b-2 print:border-black">
                  {/* # Index Column */}
                  <th className="text-center text-muted-foreground font-mono text-[10px] px-3 py-2 sticky left-0 z-40 bg-card border-r border-border min-w-[36px] print:static print:bg-gray-100 print:text-black print:w-6 print:p-0.5 print:text-[7.5pt] print:border-black/30">
                    #
                  </th>

                  {/* USN Column */}
                  <th className="text-left text-muted-foreground font-mono text-[10px] px-3 py-2 sticky left-[36px] z-40 bg-card border-r border-border min-w-[110px] print:static print:bg-gray-100 print:text-black print:w-22 print:p-1 print:text-[8pt] print:whitespace-nowrap print:border-black/30">
                    USN
                  </th>

                  {/* Student Name Column */}
                  <th className="text-left text-muted-foreground font-semibold text-[11px] px-3.5 py-2 sticky left-[146px] z-40 bg-card border-r border-border min-w-[160px] print:static print:bg-gray-100 print:text-black print:p-1 print:text-[8pt] print:max-w-[125px] print:border-black/30">
                    Student Name
                  </th>

                  {/* Session Columns */}
                  {matrix.sessions.map((sess, i) => (
                    <th 
                      key={sess.id} 
                      className="text-center px-1.5 py-2 border-r border-border/60 min-w-[52px] hover:bg-muted/30 transition-colors print:min-w-0 print:w-auto print:px-0.5 print:py-0.5 print:static print:bg-gray-100 print:text-black print:border-black/30" 
                      title={`${sess.fullDate}${sess.sub_batch_name ? ` · ${sess.sub_batch_name}` : ''}`}
                    >
                      {editMode ? (
                        <div className="flex flex-col items-center gap-1">
                          <span className="font-mono text-[10px] font-bold text-foreground print:text-[7.5pt] print:text-black">S{i + 1}</span>
                          <button 
                            onClick={() => deleteSession(sess.id)} 
                            className="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-500/10 transition-colors mx-auto block print:hidden cursor-pointer" 
                            title={`Delete Session S${i + 1} (${sess.date})`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-0.5 print:space-y-0">
                          <span className="block font-mono text-[10px] font-bold text-foreground print:text-[7.5pt] print:leading-tight print:text-black">S{i + 1}</span>
                          <span className="block text-[10px] font-medium text-muted-foreground whitespace-nowrap print:text-[6.5pt] print:leading-tight print:text-gray-700">{sess.date}</span>
                          {sess.sub_batch_name && (
                            <span className="block text-[8px] font-bold text-primary truncate max-w-[46px] mx-auto bg-primary/10 border border-primary/20 px-0.5 rounded print:max-w-none print:text-[6pt] print:leading-none print:border-gray-400 print:text-black print:bg-transparent">
                              {sess.sub_batch_name}
                            </span>
                          )}
                        </div>
                      )}
                    </th>
                  ))}

                  {/* Summary Headers */}
                  <th className="text-center text-muted-foreground font-semibold text-[11px] px-2.5 py-2 border-l border-border min-w-[44px] print:static print:bg-gray-100 print:text-black print:border-l print:border-black/40 print:w-7 print:p-0.5 print:text-[7.5pt]" title="Total Sessions Present">
                    P
                  </th>
                  <th className="text-center text-muted-foreground font-semibold text-[11px] px-2.5 py-2 min-w-[44px] print:static print:bg-gray-100 print:text-black print:border-black/40 print:w-7 print:p-0.5 print:text-[7.5pt]" title="Total Eligible Sessions">
                    T
                  </th>
                  <th className="text-center text-muted-foreground font-semibold text-[11px] px-3 py-2 min-w-[60px] print:static print:bg-gray-100 print:text-black print:border-black/40 print:w-10 print:p-0.5 print:text-[7.5pt]" title="Attendance Percentage">
                    %
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {displayedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={matrix.sessions.length + 6} className="text-center py-8 text-muted-foreground text-xs">
                      No students match your filter or search criteria.
                    </td>
                  </tr>
                ) : (
                  displayedStudents.map((student, idx) => {
                    const presentCount = student.present
                    const total = student.total
                    const pct = student.percentage
                    const isDefaulter = student.isDefaulter

                    return (
                      <tr 
                        key={student.usn} 
                        className={`hover:bg-muted/40 transition-colors print:break-inside-avoid print:page-break-inside-avoid print:border-b print:border-gray-300 ${isDefaulter ? 'bg-rose-500/[0.02]' : ''}`}
                      >
                        {/* 1. Index */}
                        <td className="px-3 py-1.5 text-muted-foreground text-center font-mono text-[10px] sticky left-0 z-20 bg-card border-r border-border print:static print:bg-transparent print:text-black print:p-0.5 print:text-[7.5pt]">
                          {idx + 1}
                        </td>

                        {/* 2. USN */}
                        <td className="px-3 py-1.5 font-mono text-xs font-semibold text-foreground sticky left-[36px] z-20 bg-card border-r border-border print:static print:bg-transparent print:text-black print:p-0.5 print:text-[8pt] print:whitespace-nowrap">
                          {student.usn}
                        </td>

                        {/* 3. Name */}
                        <td 
                          className="px-3.5 py-1.5 text-foreground font-medium sticky left-[146px] z-20 bg-card border-r border-border print:static print:bg-transparent print:text-black print:p-0.5 max-w-[180px] print:max-w-[125px] truncate" 
                          title={student.name}
                        >
                          <div className="flex items-center justify-between gap-1 min-w-0">
                            <span className="truncate text-xs print:text-[8pt]">{student.name}</span>
                            {student.sub_batches?.name && (
                              <span className="text-[9px] px-1 py-0.2 rounded font-medium bg-secondary text-muted-foreground border border-border shrink-0 print:border-gray-400 print:text-black print:text-[6.5pt] print:px-0.5 print:bg-gray-100">
                                {student.sub_batches.name}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Session Cells */}
                        {matrix.sessions.map((sess) => {
                          const isApplicable = !sess.sub_batch_id || sess.sub_batch_id === student.sub_batch_id

                          if (!isApplicable) {
                            return (
                              <td 
                                key={sess.id} 
                                className="text-center px-1 py-1 border-r border-border/40 bg-muted/10 print:static print:px-0.5 print:py-0.5 print:bg-gray-50 print:border-black/20"
                                title={`Exempt: Student is not in ${sess.sub_batch_name || 'this batch'}`}
                              >
                                <span className="text-muted-foreground/30 font-bold select-none text-xs print:text-[7.5pt] print:text-gray-400">
                                  —
                                </span>
                              </td>
                            )
                          }

                          const present = matrix.records[sess.id]?.has(student.usn)
                          const cellKey = `${sess.id}-${student.usn}`
                          const isToggling = toggling === cellKey

                          return (
                            <td 
                              key={sess.id} 
                              className="text-center px-1 py-1 border-r border-border/40 print:static print:px-0.5 print:py-0.5 print:border-black/20"
                            >
                              <button
                                onClick={() => toggleAttendance(sess.id, student.usn)}
                                disabled={!editMode || isToggling}
                                className={`w-6 h-6 mx-auto rounded font-mono text-xs font-extrabold transition-all flex items-center justify-center select-none shadow-2xs print:w-4 print:h-4 print:text-[7.5pt] print:leading-none print:shadow-none print:rounded-xs ${
                                  !editMode
                                    ? (present 
                                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40 print:bg-emerald-100 print:text-emerald-900 print:border-emerald-700 print:font-black' 
                                        : 'bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30 print:bg-rose-100 print:text-rose-900 print:border-rose-700 print:font-black')
                                    : (present
                                        ? 'bg-emerald-500/30 text-emerald-700 dark:text-emerald-300 border border-emerald-500/60 hover:bg-rose-500/30 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer ring-1 ring-emerald-500/30'
                                        : 'bg-rose-500/20 text-rose-700 dark:text-rose-400 border border-rose-500/50 hover:bg-emerald-500/30 hover:text-emerald-700 dark:hover:text-emerald-300 cursor-pointer ring-1 ring-rose-500/30')
                                }`}
                                title={
                                  !editMode 
                                    ? (present ? 'Present' : 'Absent') 
                                    : (present ? `Click to mark ${student.usn} absent` : `Click to mark ${student.usn} present`)
                                }
                              >
                                {isToggling ? (
                                  <Loader2 className="w-3 h-3 animate-spin text-primary" />
                                ) : (
                                  present ? 'P' : 'A'
                                )}
                              </button>
                            </td>
                          )
                        })}

                        {/* Summary Present */}
                        <td className="text-center px-2 py-1.5 font-bold font-mono text-foreground border-l border-border text-xs print:static print:border-l print:border-black/30 print:p-0.5 print:text-[8pt] print:text-black">
                          {presentCount}
                        </td>

                        {/* Summary Total */}
                        <td className="text-center px-2 py-1.5 text-muted-foreground font-mono text-xs print:static print:p-0.5 print:text-[8pt] print:text-black">
                          {total}
                        </td>

                        {/* Summary Percentage */}
                        <td className="text-center px-2 py-1.5 print:static print:p-0.5">
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-mono font-bold border print:text-[7.5pt] print:px-1 print:py-0 print:border-black/30 ${
                            pct >= 85 
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 print:bg-transparent print:text-black' 
                              : pct >= 75 
                                ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 print:bg-transparent print:text-black' 
                                : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 print:bg-rose-100 print:text-rose-900 print:font-black'
                          }`}>
                            {Math.round(pct)}%
                          </span>
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>

              {/* Sticky Summary Aggregate Footer */}
              <tfoot className="sticky bottom-0 z-30 print:static bg-card/95 backdrop-blur-md border-t-2 border-border shadow-md print:bg-gray-100 print:text-black print:border-t-2 print:border-black print:shadow-none">
                <tr>
                  <td 
                    className="px-3.5 py-2 text-xs font-bold text-foreground sticky left-0 z-40 bg-card border-r border-border print:static print:bg-gray-100 print:text-black print:p-1 print:text-[8pt]" 
                    colSpan={3}
                  >
                    <div className="flex items-center justify-between">
                      <span>Per-Session Total Present</span>
                      <span className="text-[10px] text-muted-foreground font-normal hidden sm:inline print:inline print:text-gray-600 print:text-[7pt]">
                        (Showing {displayedStudents.length} of {totalStudents} students)
                      </span>
                    </div>
                  </td>

                  {/* Session Present Counts */}
                  {sessionTotals.map((count, i) => (
                    <td key={i} className="text-center px-1 py-2 text-xs font-bold font-mono text-foreground border-r border-border/50 print:static print:px-0.5 print:py-1 print:text-[8pt] print:border-black/30 print:text-black">
                      {count}
                    </td>
                  ))}

                  {/* Overall Aggregates */}
                  <td className="text-center px-2 py-2 text-xs font-bold font-mono text-foreground border-l border-border print:static print:border-l print:border-black/30 print:p-0.5 print:text-[8pt] print:text-black">
                    {displayedStudents.reduce((sum, st) => sum + st.present, 0)}
                  </td>
                  <td className="text-center px-2 py-2 text-xs font-semibold font-mono text-muted-foreground print:static print:p-0.5 print:text-[8pt] print:text-black">
                    {displayedStudents.reduce((sum, st) => sum + st.total, 0)}
                  </td>
                  <td className="text-center px-2 py-2 print:static print:p-0.5">
                    {(() => {
                      const totalP = displayedStudents.reduce((sum, st) => sum + st.present, 0)
                      const totalAll = displayedStudents.reduce((sum, st) => sum + st.total, 0)
                      const avgPct = totalAll > 0 ? (totalP / totalAll) * 100 : 0
                      return (
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-mono font-bold border print:text-[7.5pt] print:px-1 print:py-0 print:border-black/30 ${
                          avgPct >= 85 
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 print:bg-transparent print:text-black' 
                            : avgPct >= 75 
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 print:bg-transparent print:text-black' 
                              : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20 print:bg-rose-100 print:text-rose-900 print:font-black'
                        }`}>
                          {Math.round(avgPct)}%
                        </span>
                      )
                    })()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Ledger Footer Bar */}
          <div className="print:hidden px-4 py-3 border-t border-border bg-card/60 flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <span>Showing <strong>{displayedStudents.length}</strong> of <strong>{totalStudents}</strong> enrolled students</span>
              {showDefaultersOnly && (
                <span className="font-semibold text-rose-500 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/20">
                  Shortage Filter Active (&lt;75%)
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span>Tip: Use <strong>Excel</strong> or <strong>Print</strong> in the top header for certified institutional transcripts</span>
            </div>
          </div>
        </div>
      )}
    </div>

      {/* Record Completed Session Modal */}
      <Modal
        isOpen={showRecordModal}
        onClose={() => setShowRecordModal(false)}
        title="Record Completed Class Session"
        subtitle={`Adds a new lecture session column to the ${currentSubject?.code || ''} register`}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Course / Subject
            </label>
            <div className="px-3 py-2 bg-secondary/50 border border-input rounded-md text-sm font-semibold text-foreground">
              {currentSubject?.name} ({currentSubject?.code})
            </div>
          </div>

          {availableBatches.length > 0 && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                Practical Lab Batch (Optional)
              </label>
              <div className="relative">
                <select
                  value={recordBatchId}
                  onChange={(e) => setRecordBatchId(e.target.value)}
                  className="w-full px-3 py-2 bg-background border border-input rounded-md text-sm text-foreground focus:ring-1 focus:ring-primary appearance-none pr-8"
                >
                  <option value="">— Entire Class (All Students) —</option>
                  {availableBatches.map(b => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Session Date &amp; Time (Optional)
            </label>
            <input
              type="datetime-local"
              value={recordDate}
              onChange={(e) => setRecordDate(e.target.value)}
              className="w-full px-3 py-2 bg-background border border-input rounded-md text-sm text-foreground font-mono focus:ring-1 focus:ring-primary"
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Leave blank to use current time. Recorded sessions are automatically created as completed.
            </p>
          </div>

          <div className="pt-3 flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => setShowRecordModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              className="flex-1"
              isLoading={recordLoading}
              onClick={handleRecordSessionSubmit}
            >
              Add Session to Register
            </Button>
          </div>
        </div>
      </Modal>

      {/* Printable Institutional Signature Block */}
      <div className="hidden print:grid grid-cols-3 text-xs pt-8 mt-10 border-t-2 border-black print-signatures print:break-inside-avoid print:page-break-inside-avoid text-black">
        <div className="text-center">
          <div className="h-12"></div>
          <p className="font-bold border-t border-black pt-1">Course Instructor Signature</p>
          <p className="text-gray-600 text-[10px]">Date: ________________</p>
        </div>
        <div className="text-center">
          <div className="h-12"></div>
          <p className="font-bold border-t border-black pt-1">Head of Department (HOD)</p>
          <p className="text-gray-600 text-[10px]">Department Seal &amp; Date</p>
        </div>
        <div className="text-center">
          <div className="h-12"></div>
          <p className="font-bold border-t border-black pt-1">Principal / Dean Academics</p>
          <p className="text-gray-600 text-[10px]">Institutional Approval</p>
        </div>
      </div>
    </div>
  )
}
