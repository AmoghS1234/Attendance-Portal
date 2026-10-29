import { BookOpen, Download, Printer, ChevronDown, Loader2, Pencil, PencilOff, Trash2, AlertTriangle, Users } from 'lucide-react'
import { useAttendanceBook } from '../hooks/useAttendanceBook'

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
    displayedStudents,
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
    if (pct >= 85) return 'text-emerald-500 dark:text-emerald-400'
    if (pct >= 75) return 'text-amber-500 dark:text-amber-400'
    return 'text-red-500 dark:text-red-400'
  }

  const getPercentageBg = (pct: number) => {
    if (pct >= 85) return 'bg-emerald-500/10 border-emerald-500/20'
    if (pct >= 75) return 'bg-amber-500/10 border-amber-500/20'
    return 'bg-red-500/10 border-red-500/20'
  }

  if (loading) return (
    <div className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-primary" />
    </div>
  )

  const totalStudents = matrix?.students.length || 0

  return (
    <div className="space-y-6 page-enter">
      {/* Printable Institutional Header (Hidden on screen, visible during window.print()) */}
      <div className="hidden print:block mb-6 border-b pb-4">
        <div className="text-center">
          <h1 className="text-xl font-bold tracking-tight uppercase">Department of Computer Science & Engineering</h1>
          <h2 className="text-sm font-semibold text-gray-700 mt-1">Official Course Attendance Register</h2>
        </div>
        <div className="grid grid-cols-2 text-xs mt-4 gap-2 border p-3 rounded">
          <div>
            <p><span className="font-semibold">Course Code:</span> {currentSubject?.code || '—'}</p>
            <p><span className="font-semibold">Course Title:</span> {currentSubject?.name || '—'}</p>
            <p><span className="font-semibold">Class / Section:</span> {formatSubjectClass(currentSubject)}</p>
          </div>
          <div className="text-right">
            <p><span className="font-semibold">Total Sessions:</span> {matrix?.sessions.length || 0}</p>
            <p><span className="font-semibold">Enrolled Students:</span> {totalStudents}</p>
            <p><span className="font-semibold">Generated Date:</span> {new Date().toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      {/* Screen Control Header */}
      <div className="print:hidden bg-card border border-border p-5 rounded-2xl shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-primary" />
              Attendance Register
            </h1>
            <p className="text-muted-foreground mt-1 text-sm">
              {currentSubject ? `${currentSubject.code} · ${currentSubject.name} · ${formatSubjectClass(currentSubject)}` : 'Select a subject'}
              {matrix && matrix.sessions.length > 0 && ` · ${matrix.sessions.length} sessions · ${totalStudents} students`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <div className="relative">
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 bg-background border border-input rounded-lg text-foreground text-sm font-medium focus:ring-2 focus:ring-primary focus:border-primary transition-colors min-w-[200px]"
              >
                {subjects.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name} ({formatSubjectClass(s)})
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-2.5 pointer-events-none" />
            </div>

            <button
              onClick={() => setEditMode(!editMode)}
              className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all duration-200 shrink-0 border ${
                editMode 
                  ? 'bg-primary/10 text-primary border-primary/30' 
                  : 'bg-secondary text-secondary-foreground border-border hover:bg-secondary/80'
              }`}
            >
              {editMode ? <PencilOff className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              {editMode ? 'Exit Edit' : 'Edit Cells'}
            </button>

            <button
              onClick={exportExcel}
              disabled={!matrix || matrix.sessions.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition-colors shrink-0"
              title="Download Excel Spreadsheet"
            >
              <Download className="w-3.5 h-3.5" /> Excel
            </button>

            <button
              onClick={printRegister}
              disabled={!matrix || matrix.sessions.length === 0}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-secondary hover:bg-secondary/80 border border-border text-foreground text-xs font-semibold rounded-lg transition-colors shrink-0"
              title="Print formal register"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>

        {/* Defaulter Alert & Filter Strip */}
        {matrix && matrix.sessions.length > 0 && (
          <div className="mt-4 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2">
              {defaultersCount > 0 ? (
                <div className="flex items-center gap-1.5 text-red-500 dark:text-red-400 font-semibold bg-red-500/10 px-2.5 py-1 rounded-md border border-red-500/20">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>{defaultersCount} student{defaultersCount !== 1 ? 's' : ''} with critical attendance shortage (&lt; 75%)</span>
                </div>
              ) : (
                <span className="text-emerald-500 dark:text-emerald-400 font-semibold bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20">
                  All students meet the 75% attendance threshold
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowDefaultersOnly(false)}
                className={`px-3 py-1 rounded-md transition-colors font-medium flex items-center gap-1.5 ${
                  !showDefaultersOnly
                    ? 'bg-primary text-primary-foreground font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground bg-muted/40'
                }`}
              >
                <Users className="w-3.5 h-3.5" /> All Students ({totalStudents})
              </button>
              <button
                onClick={() => setShowDefaultersOnly(true)}
                className={`px-3 py-1 rounded-md transition-colors font-medium flex items-center gap-1.5 ${
                  showDefaultersOnly
                    ? 'bg-red-600 text-white font-semibold shadow-xs'
                    : 'text-muted-foreground hover:text-foreground bg-muted/40'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" /> Shortage Only ({defaultersCount})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Attendance Matrix */}
      {matrixLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : !matrix || matrix.sessions.length === 0 ? (
        <div className="bg-card border border-border backdrop-blur-2xl rounded-2xl p-12 text-center shadow-sm">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-foreground text-lg font-medium">No sessions recorded yet</p>
          <p className="text-muted-foreground text-sm mt-1">
            {currentSubject ? `${currentSubject.code} — ${currentSubject.name}` : 'Select a subject to begin'}
          </p>
        </div>
      ) : (
        <div className="bg-card border border-border rounded-2xl overflow-hidden flex flex-col shadow-sm print:border-none print:shadow-none">
          {user?.role !== 'admin' && editMode && (
            <div className="print:hidden px-4 py-2 bg-primary/10 border-b border-primary/20 text-xs text-primary font-medium flex items-center justify-center gap-2">
              <Pencil className="w-3.5 h-3.5" />
              Edit Mode Active: Click any cell to toggle attendance. Click the trash icon in header to delete a session.
            </div>
          )}
          <div className="max-h-[72vh] print:max-h-none overflow-auto relative">
            <table className="w-full text-xs border-collapse">
              <thead className="sticky top-0 z-30 print:static">
                <tr className="border-b border-border bg-secondary/90 print:bg-gray-100">
                  <th className="text-center text-muted-foreground font-mono text-[10px] px-3 py-1 sticky left-0 z-40 bg-secondary/90 print:static min-w-[40px]">#</th>
                  <th className="text-left text-muted-foreground font-mono text-[10px] px-3 py-1 sticky left-[40px] z-40 bg-secondary/90 print:static min-w-[110px]">USN</th>
                  <th className="text-left text-muted-foreground font-mono text-[10px] px-3 py-1 sticky left-[150px] z-40 bg-secondary/90 print:static min-w-[140px]">Student Name</th>
                  {matrix.sessions.map((sess, i) => (
                    <th key={sess.id} className="text-center text-muted-foreground font-mono text-[10px] px-1 py-1" title={sess.fullDate}>
                      {editMode ? (
                        <button onClick={() => deleteSession(sess.id)} className="text-destructive hover:text-destructive/80 p-0.5 rounded hover:bg-destructive/10 transition-colors mx-auto block print:hidden" title="Delete this session">
                          <Trash2 className="w-3 h-3" />
                        </button>
                      ) : (
                        <div>
                          <span>S{i + 1}</span>
                          {sess.sub_batch_name && (
                            <span className="block text-[8px] font-sans font-bold text-primary truncate max-w-[40px] mx-auto">
                              {sess.sub_batch_name}
                            </span>
                          )}
                        </div>
                      )}
                    </th>
                  ))}
                  <th className="text-center text-muted-foreground font-mono text-[10px] px-2 py-1" colSpan={3}>Summary</th>
                </tr>
                <tr className="border-b border-border bg-secondary/90 print:bg-gray-100">
                  <th className="text-center text-foreground font-semibold text-xs px-3 py-2 sticky left-0 z-40 bg-secondary/90 print:static"></th>
                  <th className="text-left text-foreground font-semibold text-xs px-3 py-2 sticky left-[40px] z-40 bg-secondary/90 print:static"></th>
                  <th className="text-left text-foreground font-semibold text-xs px-3 py-2 sticky left-[150px] z-40 bg-secondary/90 print:static"></th>
                  {matrix.sessions.map(sess => (
                    <th key={sess.id} className="text-center text-muted-foreground font-medium px-1 py-2 whitespace-nowrap text-[11px]" title={sess.fullDate}>
                      {sess.date}
                    </th>
                  ))}
                  <th className="text-center text-foreground font-semibold text-xs px-2 py-2 whitespace-nowrap">P</th>
                  <th className="text-center text-foreground font-semibold text-xs px-2 py-2 whitespace-nowrap">T</th>
                  <th className="text-center text-foreground font-semibold text-xs px-2 py-2 whitespace-nowrap">%</th>
                </tr>
              </thead>
              <tbody>
                {displayedStudents.map((student, idx) => {
                  const presentCount = student.present
                  const total = student.total
                  const pct = student.percentage
                  const rowBg = idx % 2 === 0 ? 'bg-transparent' : 'bg-muted/20'

                  return (
                    <tr key={student.usn} className={`border-b border-border hover:bg-muted/40 transition-colors ${student.isDefaulter ? 'bg-red-500/5' : ''}`}>
                      <td className={`px-3 py-2 text-muted-foreground text-center ${rowBg} sticky left-0 z-20 border-r border-border print:static`}>{idx + 1}</td>
                      <td className={`px-3 py-2 font-mono font-medium text-foreground ${rowBg} sticky left-[40px] z-20 border-r border-border print:static`}>{student.usn}</td>
                      <td className={`px-3 py-2 text-foreground font-medium ${rowBg} sticky left-[150px] z-20 border-r border-border print:static truncate max-w-[160px]`} title={student.name}>
                        <div className="flex items-center gap-1.5">
                          <span>{student.name}</span>
                          {student.isDefaulter && (
                            <span className="print:hidden text-[9px] px-1 py-0.2 rounded font-bold bg-red-500/10 text-red-500 border border-red-500/20">Shortage</span>
                          )}
                        </div>
                      </td>
                      {matrix.sessions.map(sess => {
                        const isApplicable = !sess.sub_batch_id || sess.sub_batch_id === student.sub_batch_id

                        if (!isApplicable) {
                          return (
                            <td key={sess.id} className="text-center px-0 py-0 border-r border-border/40 bg-muted/10">
                              <span className="text-muted-foreground/30 font-semibold select-none text-[11px]" title={`Exempt (${sess.sub_batch_name || 'Different Batch'})`}>
                                —
                              </span>
                            </td>
                          )
                        }

                        const present = matrix.records[sess.id]?.has(student.usn)
                        const cellKey = `${sess.id}-${student.usn}`
                        const isToggling = toggling === cellKey

                        return (
                          <td key={sess.id} className="text-center px-0 py-0 border-r border-border/40">
                            <button
                              onClick={() => toggleAttendance(sess.id, student.usn)}
                              disabled={!editMode || isToggling}
                              className={`w-full py-1.5 px-1 transition-all text-xs font-bold disabled:opacity-80 print:cursor-default ${
                                !editMode 
                                  ? (present ? 'text-emerald-500 font-bold' : 'text-muted-foreground/30 font-medium')
                                  : (present
                                      ? 'text-emerald-500 hover:bg-muted/80 hover:text-destructive cursor-pointer'
                                      : 'text-muted-foreground hover:bg-muted/80 hover:text-emerald-500 cursor-pointer'
                                    )
                              }`}
                              title={!editMode ? undefined : (present ? `Mark ${student.usn} absent` : `Mark ${student.usn} present`)}
                            >
                              {isToggling ? '·' : present ? 'P' : 'A'}
                            </button>
                          </td>
                        )
                      })}
                      <td className="text-center px-2 py-2 font-bold text-foreground">{presentCount}</td>
                      <td className="text-center px-2 py-2 text-muted-foreground">{total}</td>
                      <td className="text-center px-2 py-2">
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-bold border ${getPercentageBg(pct)} ${getPercentageColor(pct)}`}>
                          {Math.round(pct)}%
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="sticky bottom-0 z-30 print:static">
                <tr className="border-t-2 border-border bg-secondary/95 print:bg-gray-100">
                  <td className="px-3 py-2 text-xs font-bold text-foreground sticky left-0 z-40 bg-secondary/95 print:static" colSpan={3}>
                    Per-Session Total Present
                  </td>
                  {sessionTotals.map((count, i) => (
                    <td key={i} className="text-center px-1 py-2 text-[11px] font-bold text-foreground">
                      {count}
                    </td>
                  ))}
                  <td className="text-center px-2 py-2 text-xs font-bold text-primary">
                    {displayedStudents.reduce((sum, st) => sum + st.present, 0)}
                  </td>
                  <td className="text-center px-2 py-2 text-xs text-muted-foreground">
                    {displayedStudents.length * matrix.sessions.length}
                  </td>
                  <td className="text-center px-2 py-2">
                    {(() => {
                      const totalP = displayedStudents.reduce((sum, st) => sum + st.present, 0)
                      const totalAll = displayedStudents.length * matrix.sessions.length
                      const avgPct = totalAll > 0 ? (totalP / totalAll) * 100 : 0
                      return (
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[11px] font-bold border ${getPercentageBg(avgPct)} ${getPercentageColor(avgPct)}`}>
                          {Math.round(avgPct)}%
                        </span>
                      )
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
