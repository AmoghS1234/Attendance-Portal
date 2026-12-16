import { useState } from 'react'
import { 
  BookOpen, Download, Printer, ChevronDown, Loader2, Pencil, PencilOff, 
  Trash2, Search, X, Plus, Users, Calendar, TrendingUp, AlertTriangle,
  GraduationCap, User, FileSpreadsheet, Layers
} from 'lucide-react'
import { useAttendanceBook } from '../hooks/useAttendanceBook'
import { Button } from '../components/ui/Button'
import Modal from '../components/Modal'

export default function AttendanceBook() {
  const {
    user,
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
    recordSession,
    isExportingAll,
    isPreparingAllPrint,
    isPrintingAll,
    setIsPrintingAll,
    allSubjectsMatrices,
    formatSubjectClass,
    getSemester,
    getDepartment,
    academicYear,
  } = useAttendanceBook()

  // Quick Record Session Modal State
  const [showRecordModal, setShowRecordModal] = useState(false)
  const [recordBatchId, setRecordBatchId] = useState('')
  const [recordDate, setRecordDate] = useState('')
  const [recordLoading, setRecordLoading] = useState(false)

  // Split Dropdown Menus for Excel & Print
  const [showExcelMenu, setShowExcelMenu] = useState(false)
  const [showPrintMenu, setShowPrintMenu] = useState(false)

  const handleRecordSessionSubmit = async () => {
    setRecordLoading(true)
    const ok = await recordSession(recordBatchId || null, recordDate || undefined)
    setRecordLoading(false)
    if (ok) {
      setShowRecordModal(false)
      setRecordBatchId('')
      setRecordDate('')
    }
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  )

  const totalStudents = studentStats.length
  const totalSessions = matrix?.sessions.length || 0
  const getSubjectTeacherName = () => {
    if (currentSubject?.users?.name && currentSubject.users.name.toLowerCase() !== currentSubject.name.toLowerCase()) {
      return currentSubject.users.name
    }
    const stTeachers = currentSubject?.subject_teachers?.map(st => st.users?.name).filter(Boolean) as string[] || []
    const validStTeachers = stTeachers.filter(name => name.toLowerCase() !== currentSubject?.name?.toLowerCase())
    if (validStTeachers.length > 0) {
      return validStTeachers.join(' & ')
    }
    if (user?.name && user.name.toLowerCase() !== currentSubject?.name?.toLowerCase()) {
      return user.name
    }
    return currentSubject?.users?.name || user?.name || 'Faculty Instructor'
  }
  const activeTeacherName = getSubjectTeacherName()
  const activeDepartment = getDepartment(
    formatSubjectClass(currentSubject),
    currentSubject?.code,
    matrix?.students[0]?.usn
  )

  return (
    <div className="space-y-6 page-enter">
      {/* On-Screen Banner when Multi-Subject Continuous Print Preview is Active */}
      {isPrintingAll && (
        <div className="print:hidden p-4 bg-primary/10 border-2 border-primary/30 rounded-xl flex flex-wrap items-center justify-between gap-3 shadow-md animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold">
              <Printer className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-foreground">
                Continuous Multi-Subject Ledger Active ({allSubjectsMatrices.length} Courses)
              </p>
              <p className="text-xs text-muted-foreground">
                All assigned course registers are loaded into a continuous institutional ledger document.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="primary" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
              Print All Now
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setIsPrintingAll(false)}>
              Exit Multi-Print
            </Button>
          </div>
        </div>
      )}

      {/* SINGLE SUBJECT: Printable Institutional Header (Hidden on screen, visible during window.print()) */}
      {!isPrintingAll && (
        <div className="hidden print:block mb-4 border-b-2 border-black pb-3 text-black">
          <div className="text-center">
            <h1 className="text-lg font-bold tracking-tight uppercase">{activeDepartment}</h1>
            <h2 className="text-xs font-semibold text-gray-800 mt-0.5">
              Official Course Attendance Register {showDefaultersOnly ? '· Attendance Shortage Notice (< 75%)' : ''}
            </h2>
          </div>
          <div className="grid grid-cols-2 text-[8.5pt] mt-3 gap-2 border border-black p-2.5 rounded bg-gray-50/50">
            <div className="space-y-0.5">
              <p><span className="font-bold">Department:</span> {activeDepartment}</p>
              <p><span className="font-bold">Faculty / Teacher Name:</span> {activeTeacherName}</p>
              <p><span className="font-bold">Course Title:</span> {currentSubject?.name || '—'}</p>
              <p><span className="font-bold">Course Code:</span> {currentSubject?.code || '—'}</p>
              <p><span className="font-bold">Semester:</span> {getSemester(formatSubjectClass(currentSubject))}</p>
              <p><span className="font-bold">Class / Section:</span> {formatSubjectClass(currentSubject)}</p>
              {selectedBatchFilter !== 'ALL' && (
                <p><span className="font-bold">Batch:</span> {
                  selectedBatchFilter === 'NO_BATCH' 
                    ? 'Unassigned Batch Students' 
                    : (availableBatches.find(b => b.id === selectedBatchFilter)?.name || selectedBatchFilter)
                }</p>
              )}
            </div>
            <div className="text-right space-y-0.5">
              <p><span className="font-bold">Academic Year:</span> {academicYear}</p>
              <p><span className="font-bold">Total Students:</span> {displayedStudents.length} of {totalStudents} enrolled</p>
              <p><span className="font-bold">Classes Conducted:</span> {totalSessions}</p>
              <p><span className="font-bold">Average Attendance:</span> {classAverage !== null ? `${classAverage}%` : '—'}</p>
              <p><span className="font-bold">Generated Date:</span> {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              {showDefaultersOnly && (
                <p className="font-bold text-rose-800">Criteria: Attendance &lt; 75% Shortage Watchlist</p>
              )}
            </div>
          </div>
        </div>
      )}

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

          {/* Export Excel Split Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExcelMenu(!showExcelMenu)}
              disabled={!matrix || isExportingAll}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-card text-foreground border border-border hover:bg-secondary hover:border-foreground/30 transition-all cursor-pointer card-depth disabled:opacity-50"
            >
              {isExportingAll ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              ) : (
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              )}
              <span>Excel</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground ml-0.5" />
            </button>

            {showExcelMenu && (
              <>
                <div 
                  className="fixed inset-0 z-30" 
                  onClick={() => setShowExcelMenu(false)} 
                />
                <div className="absolute right-0 mt-1.5 w-64 bg-card border border-border rounded-xl shadow-xl z-40 p-1.5 space-y-1 text-xs">
                  <button
                    onClick={() => {
                      setShowExcelMenu(false)
                      exportExcel('current')
                    }}
                    disabled={!matrix || totalSessions === 0}
                    className="w-full text-left p-2 rounded-lg hover:bg-secondary flex items-start gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-foreground">Current Course Excel</div>
                      <div className="text-[10px] text-muted-foreground">Download {currentSubject?.code || 'active'} attendance sheet</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setShowExcelMenu(false)
                      exportExcel('all')
                    }}
                    disabled={isExportingAll}
                    className="w-full text-left p-2 rounded-lg hover:bg-secondary flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-foreground flex items-center gap-1.5">
                        <span>All Courses (1 Workbook)</span>
                        <span className="text-[9px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-bold px-1.5 py-0.2 rounded">Mass</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">Single file with combined &amp; separate tabs for {subjects.length} courses</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Print Register Split Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowPrintMenu(!showPrintMenu)}
              disabled={!matrix || isPreparingAllPrint}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-card text-foreground border border-border hover:bg-secondary hover:border-foreground/30 transition-all cursor-pointer card-depth disabled:opacity-50"
            >
              {isPreparingAllPrint ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              ) : (
                <Printer className="w-3.5 h-3.5 text-primary" />
              )}
              <span>Print</span>
              <ChevronDown className="w-3 h-3 text-muted-foreground ml-0.5" />
            </button>

            {showPrintMenu && (
              <>
                <div 
                  className="fixed inset-0 z-30" 
                  onClick={() => setShowPrintMenu(false)} 
                />
                <div className="absolute right-0 mt-1.5 w-64 bg-card border border-border rounded-xl shadow-xl z-40 p-1.5 space-y-1 text-xs">
                  <button
                    onClick={() => {
                      setShowPrintMenu(false)
                      printRegister('current')
                    }}
                    disabled={!matrix || totalSessions === 0}
                    className="w-full text-left p-2 rounded-lg hover:bg-secondary flex items-start gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Printer className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-foreground">Print Current Course</div>
                      <div className="text-[10px] text-muted-foreground">Institutional transcript for {currentSubject?.code || 'active course'}</div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setShowPrintMenu(false)
                      printRegister('all')
                    }}
                    disabled={isPreparingAllPrint}
                    className="w-full text-left p-2 rounded-lg hover:bg-secondary flex items-start gap-2.5 transition-colors cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-foreground flex items-center gap-1.5">
                        <span>Print All Courses</span>
                        <span className="text-[9px] bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold px-1.5 py-0.2 rounded">Combined</span>
                      </div>
                      <div className="text-[10px] text-muted-foreground">Continuous document with {subjects.length} course registers &amp; signatures</div>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Official Academic Register Header Dossier (Noticeable, Distinguished Academic Block) */}
      {currentSubject && (
        <div className="print:hidden bg-card border-2 border-border/80 dark:border-slate-700 rounded-xl p-5 sm:p-6 card-depth shadow-sm relative overflow-hidden">
          {/* Subtle Institutional Accent Bar */}
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-600 via-indigo-600 to-primary" />

          {/* Top Banner: Department & Academic Year */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-4 border-b border-border/80">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center font-bold shrink-0 border border-blue-600/20">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-extrabold text-blue-700 dark:text-blue-400">
                  Institutional Academic Record
                </p>
                <h2 className="text-base sm:text-lg lg:text-xl font-black text-foreground tracking-tight">
                  {activeDepartment}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Academic Year:
              </span>
              <span className="font-mono text-xs font-bold px-3 py-1 rounded-md bg-secondary text-foreground border border-border">
                {academicYear}
              </span>
            </div>
          </div>

          {/* Prominent Attribute Panels (Larger, High Stature) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {/* 1. Course Information (Prominent / Bold) */}
            <div className="p-4 rounded-xl bg-secondary/60 dark:bg-slate-800/60 border border-border flex flex-col justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-primary" /> Course
              </span>
              <div className="mt-2">
                <p className="text-lg sm:text-xl font-black text-foreground leading-snug truncate" title={currentSubject.name}>
                  {currentSubject.name}
                </p>
                <span className="inline-block mt-1.5 font-mono text-xs font-black px-2.5 py-0.5 rounded-md bg-primary/10 text-primary border border-primary/20">
                  {currentSubject.code}
                </span>
              </div>
            </div>

            {/* 2. Faculty / Teacher (Prominent / Bold) */}
            <div className="p-4 rounded-xl bg-secondary/60 dark:bg-slate-800/60 border border-border flex flex-col justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <User className="w-4 h-4 text-blue-600 dark:text-blue-400" /> Faculty / Teacher
              </span>
              <div className="mt-2">
                <p className="text-lg sm:text-xl font-black text-foreground truncate" title={activeTeacherName}>
                  {activeTeacherName}
                </p>
                <p className="text-xs text-muted-foreground mt-1 font-semibold">
                  Course Instructor
                </p>
              </div>
            </div>

            {/* 3. Semester & Section / Class (Prominent / Bold) */}
            <div className="p-4 rounded-xl bg-secondary/60 dark:bg-slate-800/60 border border-border flex flex-col justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Class &amp; Semester
              </span>
              <div className="mt-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-extrabold text-xs px-2.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                    {getSemester(formatSubjectClass(currentSubject))}
                  </span>
                  <span className="font-mono text-base sm:text-lg font-black text-foreground truncate max-w-[150px]" title={formatSubjectClass(currentSubject)}>
                    {formatSubjectClass(currentSubject)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 font-semibold">
                  Enrolled Section / Classes
                </p>
              </div>
            </div>

            {/* 4. Active Batch & Students */}
            <div className="p-4 rounded-xl bg-secondary/60 dark:bg-slate-800/60 border border-border flex flex-col justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Selected Batch
              </span>
              <div className="mt-2">
                <p className="text-base sm:text-lg font-black text-foreground truncate">
                  {selectedBatchFilter === 'ALL'
                    ? `All Batches (${totalStudents})`
                    : selectedBatchFilter === 'NO_BATCH'
                      ? 'Unassigned to Batch'
                      : (availableBatches.find(b => b.id === selectedBatchFilter)?.name || selectedBatchFilter)}
                </p>
                <p className="text-xs text-muted-foreground mt-1 font-semibold">
                  {displayedStudents.length} of {totalStudents} students listed
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4 Sleek, Compact Metric Tiles (Smaller, Balanced Secondary Visual Weight) */}
      {matrix && (
        <div className="print:hidden grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {/* 1. Total Students */}
          <div className="bg-card border border-border/80 rounded-lg py-2.5 px-3.5 card-depth flex items-center justify-between hover:border-border transition-colors">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                Total Students
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-lg sm:text-xl font-bold font-mono text-foreground tracking-tight">
                  {totalStudents}
                </span>
                <span className="text-[11px] text-muted-foreground truncate max-w-[90px]" title={formatSubjectClass(currentSubject)}>
                  enrolled
                </span>
              </div>
            </div>
            <div className="w-7 h-7 rounded-md bg-secondary/70 border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* 2. Classes Conducted */}
          <div className="bg-card border border-border/80 rounded-lg py-2.5 px-3.5 card-depth flex items-center justify-between hover:border-border transition-colors">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                Classes Held
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-lg sm:text-xl font-bold font-mono text-foreground tracking-tight">
                  {totalSessions}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {totalSessions === 1 ? 'class' : 'classes'}
                </span>
              </div>
            </div>
            <div className="w-7 h-7 rounded-md bg-secondary/70 border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
              <Calendar className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* 3. Average Attendance */}
          <div className="bg-card border border-border/80 rounded-lg py-2.5 px-3.5 card-depth flex items-center justify-between hover:border-border transition-colors">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                Average Attendance
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-lg sm:text-xl font-bold font-mono text-foreground tracking-tight">
                  {classAverage !== null ? `${classAverage}%` : '—'}
                </span>
                {classAverage !== null && (
                  <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${
                    classAverage >= 85 
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' 
                      : classAverage >= 75 
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30' 
                        : 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/30'
                  }`}>
                    {classAverage >= 75 ? 'Valid' : '< 75%'}
                  </span>
                )}
              </div>
            </div>
            <div className="w-7 h-7 rounded-md bg-secondary/70 border border-border/80 flex items-center justify-center text-muted-foreground shrink-0">
              <TrendingUp className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* 4. Attendance Shortage (< 75%) */}
          <div className={`bg-card border rounded-lg py-2.5 px-3.5 card-depth flex items-center justify-between transition-colors ${
            defaultersCount > 0 && totalSessions > 0 ? 'border-rose-500/40 dark:border-rose-500/30' : 'border-border/80'
          }`}>
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-muted-foreground block">
                Shortage (&lt; 75%)
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className={`text-lg sm:text-xl font-bold font-mono tracking-tight ${defaultersCount > 0 && totalSessions > 0 ? 'text-rose-500' : 'text-foreground'}`}>
                  {defaultersCount}
                </span>
                {defaultersCount > 0 && totalSessions > 0 ? (
                  <button
                    onClick={() => setShowDefaultersOnly(!showDefaultersOnly)}
                    className="text-[10px] text-rose-600 dark:text-rose-400 font-bold hover:underline cursor-pointer"
                  >
                    {showDefaultersOnly ? 'Show all' : 'Filter →'}
                  </button>
                ) : (
                  <span className="text-[10.5px] text-muted-foreground">All eligible</span>
                )}
              </div>
            </div>
            <div className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 ${
              defaultersCount > 0 && totalSessions > 0 ? 'bg-rose-500/10 text-rose-500 border border-rose-500/30' : 'bg-secondary/70 text-muted-foreground border border-border/80'
            }`}>
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
        </div>
      )}

      {/* Primary Register Ledger Card (Excel Spreadsheet Appearance with Defined Gridlines) */}
      {!isPrintingAll && (
        <div className="bg-card border-2 border-slate-300 dark:border-slate-700 rounded-xl card-depth overflow-hidden print:border-none print:shadow-none print:bg-white print:overflow-visible">
          {/* Card Header Toolbar (Search, Batch, Shortage Toggle, Legend) */}
          {matrix && (
            <div className="print:hidden p-4 border-b border-slate-300 dark:border-slate-700 bg-card/80 backdrop-blur-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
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
                <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <span className="w-5 h-5 rounded font-mono font-black text-xs flex items-center justify-center bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/40">P</span>
                    <span>Present</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <span className="w-5 h-5 rounded font-mono font-black text-xs flex items-center justify-center bg-rose-500/20 text-rose-800 dark:text-rose-300 border border-rose-500/40">A</span>
                    <span>Absent</span>
                  </span>
                </div>

                <div className="hidden sm:block h-4 w-px bg-border" />

                {/* Compact Visual Thresholds */}
                <div className="flex items-center gap-2.5 text-xs font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    <span>&ge;85%</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                    <span>75–84%</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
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

              {/* Excel-Style Grid Table with Distinct High-Contrast Cell Borders */}
              <div className="max-h-[72vh] print:max-h-none overflow-auto print:overflow-visible relative print:static custom-scrollbar border-b border-slate-300 dark:border-slate-700">
                <table className="w-full text-xs border-collapse print:text-[8pt] attendance-print-table">
                <thead className="sticky top-0 z-30 print:static print:table-header-group">
                  <tr className="border-b-2 border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 print:bg-gray-100 print:text-black print:border-b-2 print:border-black">
                    {/* # Index Column */}
                    <th className="text-center font-mono text-[10px] font-bold px-3 py-2 sticky left-0 z-40 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-r-2 border-slate-300 dark:border-slate-700 min-w-[38px] print:static print:bg-gray-100 print:text-black print:w-6 print:p-0.5 print:text-[7.5pt] print:border-black/40">
                      #
                    </th>

                    {/* USN Column */}
                    <th className="text-left font-mono text-[10px] font-bold px-3 py-2 sticky left-[38px] z-40 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700 min-w-[110px] print:static print:bg-gray-100 print:text-black print:w-22 print:p-1 print:text-[8pt] print:whitespace-nowrap print:border-black/40">
                      USN
                    </th>

                    {/* Student Name Column */}
                    <th className="text-left font-bold text-[11px] px-3.5 py-2 sticky left-[148px] z-40 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-r-2 border-slate-300 dark:border-slate-700 min-w-[160px] print:static print:bg-gray-100 print:text-black print:p-1 print:text-[8pt] print:max-w-[125px] print:border-black/40">
                      Student Name
                    </th>

                    {/* Session Columns */}
                    {matrix.sessions.map((sess, i) => (
                      <th 
                        key={sess.id} 
                        className="text-center px-1.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700 min-w-[52px] hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors print:min-w-0 print:w-auto print:px-0.5 print:py-0.5 print:static print:bg-gray-100 print:text-black print:border-black/40" 
                        title={`${sess.fullDate}${sess.sub_batch_name ? ` · ${sess.sub_batch_name}` : ''}`}
                      >
                        {editMode ? (
                          <div className="flex flex-col items-center gap-1">
                            <span className="font-mono text-[10px] font-bold text-slate-800 dark:text-slate-100 print:text-[7.5pt] print:text-black">S{i + 1}</span>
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
                            <span className="block font-mono text-[10px] font-bold text-slate-800 dark:text-slate-100 print:text-[7.5pt] print:leading-tight print:text-black">S{i + 1}</span>
                            <span className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap print:text-[6.5pt] print:leading-tight print:text-gray-700">{sess.date}</span>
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
                    <th className="text-center font-bold text-[11px] px-2.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-l-2 border-slate-300 dark:border-slate-600 border-r border-slate-300 dark:border-slate-700 min-w-[44px] print:static print:bg-gray-100 print:text-black print:border-l print:border-black/40 print:w-7 print:p-0.5 print:text-[7.5pt]" title="Total Sessions Present">
                      P
                    </th>
                    <th className="text-center font-bold text-[11px] px-2.5 py-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700 min-w-[44px] print:static print:bg-gray-100 print:text-black print:border-black/40 print:w-7 print:p-0.5 print:text-[7.5pt]" title="Total Eligible Sessions">
                      T
                    </th>
                    <th className="text-center font-bold text-[11px] px-3 py-2 bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 min-w-[60px] print:static print:bg-gray-100 print:text-black print:border-black/40 print:w-10 print:p-0.5 print:text-[7.5pt]" title="Attendance Percentage">
                      %
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-300 dark:divide-slate-700">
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
                          className={`hover:bg-slate-100/60 dark:hover:bg-slate-800/40 transition-colors border-b border-slate-300 dark:border-slate-700 print:break-inside-avoid print:page-break-inside-avoid print:border-b print:border-gray-400 ${isDefaulter ? 'bg-rose-500/[0.03]' : ''}`}
                        >
                          {/* 1. Index */}
                          <td className="px-3 py-1.5 text-muted-foreground text-center font-mono text-[10px] sticky left-0 z-20 bg-card border-r-2 border-slate-300 dark:border-slate-700 print:static print:bg-transparent print:text-black print:p-0.5 print:text-[7.5pt] print:border-gray-400">
                            {idx + 1}
                          </td>

                          {/* 2. USN */}
                          <td className="px-3 py-1.5 font-mono text-xs font-bold text-foreground sticky left-[38px] z-20 bg-card border-r border-slate-300 dark:border-slate-700 print:static print:bg-transparent print:text-black print:p-0.5 print:text-[8pt] print:whitespace-nowrap print:border-gray-400">
                            {student.usn}
                          </td>

                          {/* 3. Name */}
                          <td 
                            className="px-3.5 py-1.5 text-foreground font-semibold sticky left-[148px] z-20 bg-card border-r-2 border-slate-300 dark:border-slate-700 print:static print:bg-transparent print:text-black print:p-0.5 max-w-[180px] print:max-w-[125px] truncate print:border-gray-400" 
                            title={student.name}
                          >
                            <div className="flex items-center justify-between gap-1 min-w-0">
                              <span className="truncate text-xs font-semibold print:text-[8pt]">{student.name}</span>
                              {student.sub_batches?.name && (
                                <span className="text-[9px] px-1 py-0.2 rounded font-bold bg-secondary text-foreground border border-slate-300 dark:border-slate-700 shrink-0 print:border-gray-400 print:text-black print:text-[6.5pt] print:px-0.5 print:bg-gray-100">
                                  {student.sub_batches.name}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Session Cells with Distinct Excel-Style Gridlines */}
                          {matrix.sessions.map((sess) => {
                            const isApplicable = !sess.sub_batch_id || sess.sub_batch_id === student.sub_batch_id

                            if (!isApplicable) {
                              return (
                                <td 
                                  key={sess.id} 
                                  className="text-center px-1 py-1 border-r border-slate-300 dark:border-slate-700 bg-muted/15 print:static print:px-0.5 print:py-0.5 print:bg-gray-50 print:border-gray-400"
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
                                className="text-center px-1 py-1 border-r border-slate-300 dark:border-slate-700 print:static print:px-0.5 print:py-0.5 print:border-gray-400"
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
                          <td className="text-center px-2 py-1.5 font-bold font-mono text-foreground border-l-2 border-slate-400 dark:border-slate-500 border-r border-slate-300 dark:border-slate-700 text-xs print:static print:border-l print:border-gray-400 print:p-0.5 print:text-[8pt] print:text-black">
                            {presentCount}
                          </td>

                          {/* Summary Total */}
                          <td className="text-center px-2 py-1.5 text-muted-foreground font-mono text-xs border-r border-slate-300 dark:border-slate-700 print:static print:p-0.5 print:text-[8pt] print:text-black print:border-gray-400">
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
                <tfoot className="sticky bottom-0 z-30 print:static bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-t-2 border-slate-300 dark:border-slate-700 shadow-md print:bg-gray-100 print:text-black print:border-t-2 print:border-black print:shadow-none">
                  <tr>
                    <td 
                      className="px-3.5 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 sticky left-0 z-40 bg-slate-100 dark:bg-slate-800 border-r-2 border-slate-300 dark:border-slate-700 print:static print:bg-gray-100 print:text-black print:p-1 print:text-[8pt] print:border-gray-400" 
                      colSpan={3}
                    >
                      <div className="flex items-center justify-between">
                        <span>Per-Session Total Present</span>
                        <span className="text-[10px] text-slate-600 dark:text-slate-400 font-normal hidden sm:inline print:inline print:text-gray-600 print:text-[7pt]">
                          (Showing {displayedStudents.length} of {totalStudents} students)
                        </span>
                      </div>
                    </td>

                    {/* Session Present Counts */}
                    {sessionTotals.map((count, i) => (
                      <td key={i} className="text-center px-1 py-2 text-xs font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-r border-slate-300 dark:border-slate-700 print:static print:px-0.5 print:py-1 print:text-[8pt] print:border-gray-400 print:text-black">
                        {count}
                      </td>
                    ))}

                    {/* Overall Aggregates */}
                    <td className="text-center px-2 py-2 text-xs font-bold font-mono bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border-l-2 border-slate-300 dark:border-slate-600 border-r border-slate-300 dark:border-slate-700 print:static print:border-l print:border-gray-400 print:p-0.5 print:text-[8pt] print:text-black">
                      {displayedStudents.reduce((sum, st) => sum + st.present, 0)}
                    </td>
                    <td className="text-center px-2 py-2 text-xs font-semibold font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-r border-slate-300 dark:border-slate-700 print:static print:p-0.5 print:text-[8pt] print:text-black print:border-gray-400">
                      {displayedStudents.reduce((sum, st) => sum + st.total, 0)}
                    </td>
                    <td className="text-center px-2 py-2 bg-slate-100 dark:bg-slate-800 print:static print:p-0.5">
                      {(() => {
                        const totalP = displayedStudents.reduce((sum, st) => sum + st.present, 0)
                        const totalAll = displayedStudents.reduce((sum, st) => sum + st.total, 0)
                        const avgPct = totalAll > 0 ? (totalP / totalAll) * 100 : 0
                        return (
                          <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-mono font-bold border print:text-[7.5pt] print:px-1 print:py-0 print:border-black/30 ${
                            avgPct >= 85 
                              ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 print:bg-transparent print:text-black' 
                              : avgPct >= 75 
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30 print:bg-transparent print:text-black' 
                                : 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/30 print:bg-rose-100 print:text-rose-900 print:font-black'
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
                <span>Tip: Click <strong>Excel</strong> or <strong>Print</strong> for single-course or multi-subject institutional exports</span>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* MULTI-SUBJECT CONTINUOUS PRINT VIEW: Rendered when isPrintingAll is true */}
      {isPrintingAll && (
        <div className="hidden print:block space-y-12">
          {allSubjectsMatrices.map((item, idx) => (
            <section key={item.subject.id} className="page-break-after-always break-after-page mb-8 text-black">
              {/* Repeating Institutional Header for Each Subject */}
              <div className="mb-4 border-b-2 border-black pb-3">
                <div className="text-center">
                  <h1 className="text-lg font-bold tracking-tight uppercase">{item.department || 'Departmental Academic Record'}</h1>
                  <h2 className="text-xs font-semibold text-gray-800 mt-0.5">
                    Official Course Attendance Register &bull; Course {idx + 1} of {allSubjectsMatrices.length}
                  </h2>
                </div>
                <div className="grid grid-cols-2 text-[8.5pt] mt-3 gap-2 border border-black p-2.5 rounded bg-gray-50/50">
                  <div className="space-y-0.5">
                    <p><span className="font-bold">Department:</span> {item.department}</p>
                    <p><span className="font-bold">Faculty / Teacher Name:</span> {item.teacherName}</p>
                    <p><span className="font-bold">Course Title:</span> {item.subject.name}</p>
                    <p><span className="font-bold">Course Code:</span> {item.subject.code}</p>
                    <p><span className="font-bold">Semester:</span> {item.semester}</p>
                    <p><span className="font-bold">Class / Section:</span> {item.className}</p>
                  </div>
                  <div className="text-right space-y-0.5">
                    <p><span className="font-bold">Academic Year:</span> {academicYear}</p>
                    <p><span className="font-bold">Total Students:</span> {item.totalStudents}</p>
                    <p><span className="font-bold">Classes Conducted:</span> {item.totalSessions}</p>
                    <p><span className="font-bold">Average Attendance:</span> {item.classAverage !== null ? `${item.classAverage}%` : '—'}</p>
                    <p><span className="font-bold">Generated Date:</span> {new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                  </div>
                </div>
              </div>

              {/* Attendance Table */}
              <table className="w-full text-xs border-collapse print:text-[8pt] attendance-print-table">
                <thead className="print:table-header-group">
                  <tr className="bg-gray-100 text-black border-b-2 border-black">
                    <th className="text-center w-6 p-0.5 text-[7.5pt] border border-black/40">#</th>
                    <th className="text-left w-22 p-1 text-[8pt] whitespace-nowrap border border-black/40">USN</th>
                    <th className="text-left p-1 text-[8pt] max-w-[125px] border border-black/40">Student Name</th>
                    {item.matrix.sessions.map((sess, sIdx) => (
                      <th key={sess.id} className="text-center p-0.5 border border-black/40 min-w-0">
                        <span className="block font-mono text-[7.5pt] leading-tight text-black">S{sIdx + 1}</span>
                        <span className="block text-[6.5pt] leading-tight text-gray-700">{sess.date}</span>
                      </th>
                    ))}
                    <th className="text-center w-7 p-0.5 text-[7.5pt] border border-black/40">P</th>
                    <th className="text-center w-7 p-0.5 text-[7.5pt] border border-black/40">T</th>
                    <th className="text-center w-10 p-0.5 text-[7.5pt] border border-black/40">%</th>
                  </tr>
                </thead>
                <tbody>
                  {item.stats.map((st, stIdx) => (
                    <tr key={st.usn} className="print:break-inside-avoid print:page-break-inside-avoid border-b border-gray-400">
                      <td className="p-0.5 text-center font-mono text-[7.5pt] border border-gray-400">{stIdx + 1}</td>
                      <td className="p-0.5 font-mono text-[8pt] border border-gray-400 whitespace-nowrap">{st.usn}</td>
                      <td className="p-0.5 text-[8pt] border border-gray-400 truncate max-w-[125px]">
                        <div className="flex items-center justify-between gap-1">
                          <span>{st.name}</span>
                          {st.sub_batches?.name && (
                            <span className="text-[6.5pt] px-0.5 bg-gray-100 border border-gray-400 text-black rounded">
                              {st.sub_batches.name}
                            </span>
                          )}
                        </div>
                      </td>
                      {item.matrix.sessions.map((sess) => {
                        const isApplicable = !sess.sub_batch_id || sess.sub_batch_id === st.sub_batch_id
                        if (!isApplicable) {
                          return <td key={sess.id} className="text-center p-0.5 border border-gray-400 bg-gray-50 text-gray-400 text-[7.5pt]">—</td>
                        }
                        const present = item.matrix.records[sess.id]?.has(st.usn)
                        return (
                          <td key={sess.id} className="text-center p-0.5 border border-gray-400">
                            <span className={`inline-block w-4 h-4 text-center text-[7.5pt] leading-4 font-black rounded-xs ${
                              present ? 'bg-emerald-100 text-emerald-900 border border-emerald-700' : 'bg-rose-100 text-rose-900 border border-rose-700'
                            }`}>
                              {present ? 'P' : 'A'}
                            </span>
                          </td>
                        )
                      })}
                      <td className="text-center p-0.5 font-mono text-[8pt] font-bold border border-gray-400">{st.present}</td>
                      <td className="text-center p-0.5 font-mono text-[8pt] border border-gray-400">{st.total}</td>
                      <td className="text-center p-0.5 font-mono text-[7.5pt] border border-gray-400">{Math.round(st.percentage)}%</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-black bg-gray-100">
                  <tr>
                    <td colSpan={3} className="p-1 font-bold text-[8pt] border border-black/40">Per-Session Total Present</td>
                    {item.sessionTotals.map((tot, tIdx) => (
                      <td key={tIdx} className="text-center p-0.5 font-bold font-mono text-[8pt] border border-black/40">{tot}</td>
                    ))}
                    <td className="text-center p-0.5 font-bold font-mono text-[8pt] border border-black/40">{item.stats.reduce((s, st) => s + st.present, 0)}</td>
                    <td className="text-center p-0.5 font-semibold font-mono text-[8pt] border border-black/40">{item.stats.reduce((s, st) => s + st.total, 0)}</td>
                    <td className="text-center p-0.5 font-bold text-[7.5pt] border border-black/40">{item.classAverage !== null ? `${item.classAverage}%` : '—'}</td>
                  </tr>
                </tfoot>
              </table>

              {/* Institutional Signatures Block for each subject */}
              <div className="grid grid-cols-3 text-xs pt-8 mt-8 border-t-2 border-black print-signatures print:break-inside-avoid print:page-break-inside-avoid text-black">
                <div className="text-center">
                  <div className="h-10"></div>
                  <p className="font-bold border-t border-black pt-1">Course Instructor ({item.teacherName})</p>
                  <p className="text-gray-600 text-[10px]">Date: ________________</p>
                </div>
                <div className="text-center">
                  <div className="h-10"></div>
                  <p className="font-bold border-t border-black pt-1">Head of Department (HOD)</p>
                  <p className="text-gray-600 text-[10px]">Department Seal &amp; Date</p>
                </div>
                <div className="text-center">
                  <div className="h-10"></div>
                  <p className="font-bold border-t border-black pt-1">Principal / Dean Academics</p>
                  <p className="text-gray-600 text-[10px]">Institutional Approval</p>
                </div>
              </div>
            </section>
          ))}
        </div>
      )}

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
              {currentSubject?.code} — {currentSubject?.name} ({formatSubjectClass(currentSubject)})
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
                  className="w-full px-3 py-2 bg-background border border-input rounded-md text-sm text-foreground focus:ring-1 focus:ring-primary appearance-none pr-8 cursor-pointer"
                >
                  <option value="">— Entire Class (All Students) —</option>
                  {availableBatches.map(b => (
                    <option key={b.id} value={b.id}>Batch {b.name} only</option>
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

      {/* Printable Institutional Signature Block (SINGLE SUBJECT) */}
      {!isPrintingAll && (
        <div className="hidden print:grid grid-cols-3 text-xs pt-8 mt-10 border-t-2 border-black print-signatures print:break-inside-avoid print:page-break-inside-avoid text-black">
          <div className="text-center">
            <div className="h-12"></div>
            <p className="font-bold border-t border-black pt-1">Course Instructor ({activeTeacherName})</p>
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
      )}
    </div>
  )
}
