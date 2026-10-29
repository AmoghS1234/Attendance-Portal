import { 
  BookOpen, Download, Printer, ChevronDown, Loader2, Pencil, PencilOff, 
  Trash2, AlertTriangle, Users, Search, X, TrendingUp, Calendar, CheckCircle2
} from 'lucide-react'
import { useAttendanceBook } from '../hooks/useAttendanceBook'
import { Badge } from '../components/ui/Badge'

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
    sessionTotals
  } = useAttendanceBook()

  const formatSubjectClass = (sub?: typeof currentSubject) => {
    if (!sub) return '—'
    const scNames = sub.subject_classes?.map(sc => sc.classes?.name).filter(Boolean) as string[] || []
    const all = sub.classes?.name ? [sub.classes.name, ...scNames] : scNames
    const unique = Array.from(new Set(all))
    return unique.length > 0 ? unique.join(' + ') : '—'
  }

  const getPercentageColor = (pct: number) => {
    if (pct >= 85) return 'text-emerald-600 dark:text-emerald-400 font-bold'
    if (pct >= 75) return 'text-amber-600 dark:text-amber-400 font-bold'
    return 'text-rose-600 dark:text-rose-400 font-bold'
  }

  const getPercentageBadge = (pct: number) => {
    const rounded = Math.round(pct)
    if (pct >= 85) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
          {rounded}%
        </span>
      )
    }
    if (pct >= 75) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/25">
          {rounded}%
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        {rounded}%
      </span>
    )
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
      <div className="hidden print:block mb-6 border-b pb-4">
        <div className="text-center">
          <h1 className="text-xl font-bold tracking-tight uppercase">Department of Computer Science &amp; Engineering</h1>
          <h2 className="text-sm font-semibold text-gray-700 mt-1">Official Course Attendance Register</h2>
        </div>
        <div className="grid grid-cols-2 text-xs mt-4 gap-2 border p-3 rounded">
          <div>
            <p><span className="font-semibold">Course Code:</span> {currentSubject?.code || '—'}</p>
            <p><span className="font-semibold">Course Title:</span> {currentSubject?.name || '—'}</p>
            <p><span className="font-semibold">Class / Section:</span> {formatSubjectClass(currentSubject)}</p>
          </div>
          <div className="text-right">
            <p><span className="font-semibold">Total Sessions:</span> {totalSessions}</p>
            <p><span className="font-semibold">Enrolled Students:</span> {totalStudents}</p>
            <p><span className="font-semibold">Generated Date:</span> {new Date().toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      {/* Screen Control Hero Card */}
      <div className="print:hidden bg-card border border-border/80 p-5 sm:p-6 rounded-2xl shadow-xs space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-primary/10 text-primary border border-primary/20">
                <BookOpen className="w-5 h-5" />
              </span>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  Attendance Register
                </h1>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  Institutional course attendance book, automated matrix calculations, and defaulter tracking
                </p>
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Subject Selector */}
            <div className="relative">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="appearance-none pl-3.5 pr-9 py-2 bg-background border border-input rounded-xl text-foreground text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-primary focus:border-primary transition-all min-w-[220px] shadow-2xs"
              >
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} · {s.name} ({formatSubjectClass(s)})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Edit Mode Toggle Button */}
            <button
              onClick={() => setEditMode(!editMode)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl transition-all border shadow-2xs cursor-pointer ${
                editMode 
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30 ring-2 ring-amber-500/20' 
                  : 'bg-secondary text-secondary-foreground border-border hover:bg-secondary/80'
              }`}
            >
              {editMode ? <PencilOff className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              {editMode ? 'Exit Edit' : 'Edit Attendance'}
            </button>

            {/* Export Excel Button */}
            <button
              onClick={exportExcel}
              disabled={!matrix || totalSessions === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl transition-all shadow-xs cursor-pointer"
              title="Download Excel Spreadsheet Report"
            >
              <Download className="w-3.5 h-3.5" /> Excel Report
            </button>

            {/* Print Formal Register Button */}
            <button
              onClick={printRegister}
              disabled={!matrix || totalSessions === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-secondary hover:bg-secondary/80 disabled:opacity-40 border border-border text-foreground text-xs font-semibold rounded-xl transition-all shadow-2xs cursor-pointer"
              title="Print formal signed institutional ledger"
            >
              <Printer className="w-3.5 h-3.5" /> Print Register
            </button>
          </div>
        </div>

        {/* Executive Overview KPI Cards */}
        {matrix && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 pt-4 border-t border-border/80">
            {/* 1. Class Average Attendance */}
            <div className="bg-secondary/40 border border-border/70 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-primary" /> Class Average
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className={`text-2xl font-bold ${getPercentageColor(classAverage)}`}>
                  {classAverage}%
                </span>
                <span className="text-[10px] text-muted-foreground">
                  (min 75% req.)
                </span>
              </div>
            </div>

            {/* 2. Total Sessions Recorded */}
            <div className="bg-secondary/40 border border-border/70 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-primary" /> Sessions Held
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-foreground">
                  {totalSessions}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  lectures &amp; labs
                </span>
              </div>
            </div>

            {/* 3. Enrolled Roster */}
            <div className="bg-secondary/40 border border-border/70 rounded-xl p-3.5 flex flex-col justify-between">
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-primary" /> Enrolled Roster
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-foreground">
                  {totalStudents}
                </span>
                <span className="text-[11px] text-muted-foreground truncate" title={formatSubjectClass(currentSubject)}>
                  {formatSubjectClass(currentSubject)}
                </span>
              </div>
            </div>

            {/* 4. Attendance Shortage Watchlist */}
            <div className={`border rounded-xl p-3.5 flex flex-col justify-between transition-colors ${
              defaultersCount > 0 
                ? 'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-400' 
                : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-400'
            }`}>
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1">
                  {defaultersCount > 0 ? (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500" /> Shortage Watchlist
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> 100% Eligible
                    </>
                  )}
                </span>
                {defaultersCount > 0 && (
                  <button
                    onClick={() => setShowDefaultersOnly(!showDefaultersOnly)}
                    className="text-[10px] font-bold px-2 py-0.5 rounded bg-rose-500 text-white hover:bg-rose-600 transition-colors cursor-pointer"
                  >
                    {showDefaultersOnly ? 'Show All' : 'Filter Shortage'}
                  </button>
                )}
              </div>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold">
                  {defaultersCount}
                </span>
                <span className="text-[11px] opacity-80">
                  students below 75%
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Screen Search, Sub-batch Filters & Legend Strip */}
      {matrix && totalSessions > 0 && (
        <div className="print:hidden bg-card border border-border/80 p-4 rounded-2xl shadow-xs space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student name or USN..."
                className="w-full pl-8 pr-8 py-1.5 bg-background border border-input rounded-xl text-xs sm:text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground absolute right-2 top-1/2 -translate-y-1/2"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick Segmented Filters */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Lab Batch Filter (if batches exist) */}
              {availableBatches.length > 0 && (
                <div className="relative">
                  <select
                    value={selectedBatchFilter}
                    onChange={(e) => setSelectedBatchFilter(e.target.value)}
                    className="appearance-none pl-2.5 pr-7 py-1.5 bg-background border border-input rounded-lg text-xs font-semibold text-foreground focus:ring-2 focus:ring-primary"
                  >
                    <option value="ALL">All Batches ({totalStudents})</option>
                    {availableBatches.map(b => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                    <option value="NO_BATCH">Unassigned to Batch</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-muted-foreground absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              )}

              {/* All / Defaulters Pill Selector */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-secondary border border-border">
                <button
                  onClick={() => setShowDefaultersOnly(false)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    !showDefaultersOnly
                      ? 'bg-primary text-primary-foreground shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  All ({totalStudents})
                </button>
                <button
                  onClick={() => setShowDefaultersOnly(true)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                    showDefaultersOnly
                      ? 'bg-rose-600 text-white shadow-2xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Shortage ({defaultersCount})
                </button>
              </div>
            </div>
          </div>

          {/* Clean Visual Legend */}
          <div className="pt-2 border-t border-border/50 flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-semibold text-foreground">Cell Legend:</span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/30">P</span>
                <span>Present</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-4 rounded text-[10px] font-bold bg-rose-500/15 text-rose-500 flex items-center justify-center border border-rose-500/30">A</span>
                <span>Absent</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="text-muted-foreground font-mono select-none">—</span>
                <span>Exempt (Not in practical batch)</span>
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> &ge; 85% Excellent
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" /> 75–84% Valid
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" /> &lt; 75% Shortage
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Attendance Matrix */}
      {matrixLoading ? (
        <div className="bg-card border border-border rounded-2xl p-16 flex flex-col items-center justify-center shadow-xs">
          <Loader2 className="w-8 h-8 animate-spin text-primary mb-3" />
          <p className="text-sm font-semibold text-foreground">Hydrating Attendance Matrix...</p>
          <p className="text-xs text-muted-foreground mt-0.5">Calculating session enrollments and attendance records</p>
        </div>
      ) : !matrix || totalSessions === 0 ? (
        <div className="bg-card border border-border rounded-2xl p-12 text-center shadow-xs">
          <BookOpen className="w-12 h-12 text-muted-foreground/60 mx-auto mb-3" />
          <p className="text-foreground text-base font-bold">No sessions recorded yet</p>
          <p className="text-muted-foreground text-xs mt-1 max-w-sm mx-auto">
            {currentSubject ? `${currentSubject.code} · ${currentSubject.name}` : 'Select a course to view records'}
          </p>
          <p className="text-muted-foreground/80 text-[11px] mt-2">
            Tap an RFID card or launch a live session to record attendance into this register.
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border/80 rounded-2xl overflow-hidden flex flex-col shadow-xs print:border-none print:shadow-none">
          {editMode && (
            <div className="print:hidden px-4 py-2.5 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-700 dark:text-amber-400 font-semibold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 shrink-0 text-amber-500" />
                <span>
                  <strong>Edit Mode Active:</strong> Click any cell to toggle attendance between Present and Absent. Click the red trash icon in a column header to delete a session.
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

          <div className="max-h-[72vh] print:max-h-none overflow-auto relative custom-scrollbar">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-30 print:static">
                <tr className="border-b border-border bg-card/95 backdrop-blur-md shadow-2xs">
                  {/* # Index Column */}
                  <th className="text-center text-muted-foreground font-mono text-[10px] px-3 py-2.5 sticky left-0 z-40 bg-card border-r border-border/70 min-w-[40px]">
                    #
                  </th>

                  {/* USN Column */}
                  <th className="text-left text-muted-foreground font-mono text-[10px] px-3 py-2.5 sticky left-[40px] z-40 bg-card border-r border-border/70 min-w-[120px]">
                    USN
                  </th>

                  {/* Student Name Column */}
                  <th className="text-left text-muted-foreground font-semibold text-[11px] px-3.5 py-2.5 sticky left-[160px] z-40 bg-card border-r border-border/80 min-w-[170px]">
                    Student Name
                  </th>

                  {/* Session Columns */}
                  {matrix.sessions.map((sess, i) => (
                    <th 
                      key={sess.id} 
                      className="text-center px-1.5 py-2 border-r border-border/50 min-w-[56px] transition-colors hover:bg-muted/30" 
                      title={`${sess.fullDate}${sess.sub_batch_name ? ` · ${sess.sub_batch_name}` : ''}`}
                    >
                      {editMode ? (
                        <div className="flex flex-col items-center gap-1">
                          <span className="font-mono text-[10px] font-bold text-foreground">S{i + 1}</span>
                          <button 
                            onClick={() => deleteSession(sess.id)} 
                            className="p-1 rounded-md text-rose-500 hover:text-rose-700 hover:bg-rose-500/10 transition-colors mx-auto block print:hidden cursor-pointer" 
                            title={`Delete Session S${i + 1} (${sess.date})`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <span className="block font-mono text-[10px] font-bold text-foreground">S{i + 1}</span>
                          <span className="block text-[10px] font-medium text-muted-foreground whitespace-nowrap">{sess.date}</span>
                          {sess.sub_batch_name && (
                            <span className="block text-[8px] font-bold text-primary truncate max-w-[50px] mx-auto bg-primary/10 border border-primary/20 px-1 rounded">
                              {sess.sub_batch_name}
                            </span>
                          )}
                        </div>
                      )}
                    </th>
                  ))}

                  {/* Summary Headers */}
                  <th className="text-center text-muted-foreground font-semibold text-[11px] px-2.5 py-2 border-l border-border/70 min-w-[48px]" title="Total Sessions Present">
                    P
                  </th>
                  <th className="text-center text-muted-foreground font-semibold text-[11px] px-2.5 py-2 min-w-[48px]" title="Total Eligible Sessions">
                    T
                  </th>
                  <th className="text-center text-muted-foreground font-semibold text-[11px] px-3 py-2 min-w-[68px]" title="Attendance Percentage">
                    %
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border/60">
                {displayedStudents.length === 0 ? (
                  <tr>
                    <td colSpan={matrix.sessions.length + 6} className="text-center py-10 text-muted-foreground text-xs">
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
                        className={`hover:bg-muted/30 transition-colors ${isDefaulter ? 'bg-rose-500/[0.03]' : ''}`}
                      >
                        {/* 1. Index */}
                        <td className="px-3 py-2 text-muted-foreground text-center font-mono text-[11px] sticky left-0 z-20 bg-card border-r border-border/70 print:static">
                          {idx + 1}
                        </td>

                        {/* 2. USN */}
                        <td className="px-3 py-2 font-mono text-xs font-semibold text-foreground sticky left-[40px] z-20 bg-card border-r border-border/70 print:static">
                          {student.usn}
                        </td>

                        {/* 3. Name */}
                        <td 
                          className="px-3.5 py-2 text-foreground font-medium sticky left-[160px] z-20 bg-card border-r border-border/80 print:static max-w-[190px] truncate" 
                          title={student.name}
                        >
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <span className="truncate text-xs">{student.name}</span>
                            {student.sub_batches?.name && (
                              <Badge variant="secondary" size="sm" className="text-[9px] px-1.5 py-0 shrink-0">
                                {student.sub_batches.name}
                              </Badge>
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
                                className="text-center px-1 py-1.5 border-r border-border/40 bg-muted/20"
                                title={`Exempt: Student is not in ${sess.sub_batch_name || 'this batch'}`}
                              >
                                <span className="text-muted-foreground/30 font-bold select-none text-xs">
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
                              className="text-center px-1 py-1 border-r border-border/40"
                            >
                              <button
                                onClick={() => toggleAttendance(sess.id, student.usn)}
                                disabled={!editMode || isToggling}
                                className={`w-7 h-7 mx-auto rounded-lg text-xs font-bold transition-all flex items-center justify-center select-none ${
                                  !editMode
                                    ? (present 
                                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25' 
                                        : 'text-muted-foreground/35 hover:text-muted-foreground')
                                    : (present
                                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 hover:bg-rose-500/20 hover:text-rose-600 hover:border-rose-500/40 cursor-pointer shadow-2xs'
                                        : 'bg-secondary text-muted-foreground border border-border hover:bg-emerald-500/20 hover:text-emerald-600 hover:border-emerald-500/30 cursor-pointer shadow-2xs')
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
                        <td className="text-center px-2 py-2 font-bold text-foreground border-l border-border/70 text-xs">
                          {presentCount}
                        </td>

                        {/* Summary Total */}
                        <td className="text-center px-2 py-2 text-muted-foreground font-medium text-xs">
                          {total}
                        </td>

                        {/* Summary Percentage */}
                        <td className="text-center px-2 py-2">
                          {getPercentageBadge(pct)}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>

              {/* Sticky Summary Aggregate Footer */}
              <tfoot className="sticky bottom-0 z-30 print:static bg-card/95 backdrop-blur-md border-t-2 border-border shadow-md">
                <tr>
                  <td 
                    className="px-3.5 py-2.5 text-xs font-bold text-foreground sticky left-0 z-40 bg-card border-r border-border/80 print:static" 
                    colSpan={3}
                  >
                    <div className="flex items-center justify-between">
                      <span>Per-Session Total Present</span>
                      <span className="text-[10px] text-muted-foreground font-normal hidden sm:inline">
                        (Showing {displayedStudents.length} of {totalStudents} students)
                      </span>
                    </div>
                  </td>

                  {/* Session Present Counts */}
                  {sessionTotals.map((count, i) => (
                    <td key={i} className="text-center px-1 py-2 text-xs font-bold text-primary border-r border-border/50">
                      {count}
                    </td>
                  ))}

                  {/* Overall Aggregates */}
                  <td className="text-center px-2 py-2 text-xs font-bold text-primary border-l border-border/70">
                    {displayedStudents.reduce((sum, st) => sum + st.present, 0)}
                  </td>
                  <td className="text-center px-2 py-2 text-xs font-semibold text-muted-foreground">
                    {displayedStudents.reduce((sum, st) => sum + st.total, 0)}
                  </td>
                  <td className="text-center px-2 py-2">
                    {(() => {
                      const totalP = displayedStudents.reduce((sum, st) => sum + st.present, 0)
                      const totalAll = displayedStudents.reduce((sum, st) => sum + st.total, 0)
                      const avgPct = totalAll > 0 ? (totalP / totalAll) * 100 : 0
                      return getPercentageBadge(avgPct)
                    })()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Printable Institutional Signature Block */}
      <div className="hidden print:grid grid-cols-3 text-xs pt-12 mt-8 border-t border-gray-400">
        <div className="text-center">
          <div className="h-10"></div>
          <p className="font-semibold border-t border-gray-400 pt-1">Course Instructor Signature</p>
          <p className="text-gray-500 text-[10px]">Date: ________________</p>
        </div>
        <div className="text-center">
          <div className="h-10"></div>
          <p className="font-semibold border-t border-gray-400 pt-1">Head of Department (HOD)</p>
          <p className="text-gray-500 text-[10px]">Department Seal &amp; Date</p>
        </div>
        <div className="text-center">
          <div className="h-10"></div>
          <p className="font-semibold border-t border-gray-400 pt-1">Principal / Dean Academics</p>
          <p className="text-gray-500 text-[10px]">Institutional Approval</p>
        </div>
      </div>
    </div>
  )
}
