import { useState } from 'react'
import {
  formatTaskDueDate,
  getLocalDateKey,
  getMergedRecommendations,
} from '../utils/academicHelpers'
import {
  SubjectBarChart,
  TaskCompletionDoughnut,
  WeeklyEngagementBarChart,
} from './Charts'
import SpoilerText from './SpoilerText'

const CARD = 'rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-700/70 dark:bg-[#181e38]'

export function AcademicProgressView({ data, searchQuery, onSaveSubjects }) {
  const [draftGrades, setDraftGrades] = useState({})
  const [savingGrades, setSavingGrades] = useState(false)
  const [savedBanner, setSavedBanner] = useState(false)

  const query = searchQuery.trim().toLowerCase()
  const subjects = data.subjects.filter((s) =>
    query
      ? s.name.toLowerCase().includes(query) ||
        s.shortName.toLowerCase().includes(query) ||
        s.teacher.toLowerCase().includes(query)
      : true
  )

  const hasDraftChanges = Object.keys(draftGrades).length > 0

  const getDisplayedGrade = (subject) => {
    if (Object.prototype.hasOwnProperty.call(draftGrades, subject.id)) {
      const parsed = Number(draftGrades[subject.id])
      return Number.isNaN(parsed) ? Number(subject.grade || 0) : Math.min(100, Math.max(0, parsed))
    }
    return Number(subject.grade || 0)
  }

  const average =
    data.subjects.length > 0
      ? (
          data.subjects.reduce((sum, s) => sum + getDisplayedGrade(s), 0) /
          data.subjects.length
        ).toFixed(2)
      : '0.00'

  const handleGradeChange = (subjectId, value) => {
    setSavedBanner(false)
    setDraftGrades((prev) => ({ ...prev, [subjectId]: value }))
  }

  const handleSaveGrades = async (e) => {
    e.preventDefault()
    if (!onSaveSubjects) return
    setSavingGrades(true)
    try {
      const nextSubjects = data.subjects.map((subject) => {
        if (!Object.prototype.hasOwnProperty.call(draftGrades, subject.id)) {
          return subject
        }
        const raw = Number(draftGrades[subject.id])
        const cleaned =
          String(draftGrades[subject.id]).trim() === '' || Number.isNaN(raw)
            ? Number(subject.grade || 0)
            : Math.min(100, Math.max(0, raw))
        return { ...subject, grade: cleaned }
      })
      await onSaveSubjects(nextSubjects)
      setDraftGrades({})
      setSavedBanner(true)
      setTimeout(() => setSavedBanner(false), 2500)
    } finally {
      setSavingGrades(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Academic Progress</h1>
            <span className="rounded-full bg-[#eef0fb] px-3 py-0.5 text-xs font-bold text-[#35408e] dark:bg-[#232b52] dark:text-[#ffd41c]">
              Average: {average}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Track and update your subject grades, monitor progress, and print your summary report.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl bg-[#35408e] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#262f6d] dark:bg-[#ffd41c] dark:text-[#232b66]"
          >
            Print Summary
          </button>
        </div>
      </div>

      <div className={`${CARD} p-5`}>
        <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Grades by Subject</h2>
        <SubjectBarChart subjects={data.subjects} />
      </div>

      <form onSubmit={handleSaveGrades} className={`${CARD} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-slate-700/70">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Enrolled Subjects</h2>
            <span className="text-[11px] text-slate-400">
              Update any grade below and click Save Grades
            </span>
          </div>
          {onSaveSubjects && (
            <div className="flex items-center gap-2">
              {savedBanner && (
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  Saved!
                </span>
              )}
              <button
                type="submit"
                disabled={savingGrades || !hasDraftChanges}
                className="rounded-xl bg-[#ffd41c] px-4 py-1.5 text-xs font-bold text-[#232b66] shadow-sm transition hover:brightness-95 disabled:opacity-50"
              >
                {savingGrades ? 'Saving...' : 'Save Grades'}
              </button>
            </div>
          )}
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-700/60">
          {subjects.map((subject) => {
            const pct = getDisplayedGrade(subject)
            const inputVal = Object.prototype.hasOwnProperty.call(draftGrades, subject.id)
              ? draftGrades[subject.id]
              : String(subject.grade ?? 0)
            return (
              <div
                key={subject.id}
                className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{subject.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{subject.teacher}</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="hidden w-28 sm:block">
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                      <div
                        className="h-full rounded-full bg-[#35408e] transition-all duration-200 dark:bg-[#ffd41c]"
                        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                      />
                    </div>
                  </div>
                  {onSaveSubjects ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        step="0.5"
                        aria-label={`${subject.name} grade`}
                        value={inputVal}
                        onChange={(e) => handleGradeChange(subject.id, e.target.value)}
                        className="w-18 rounded-lg border border-slate-200 bg-[#f5f6fb] px-2 py-1 text-center text-xs font-bold text-[#35408e] outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-[#ffd41c] dark:focus:border-[#ffd41c]"
                      />
                      <span className="text-xs font-bold text-slate-400">%</span>
                    </div>
                  ) : (
                    <span className="rounded-lg bg-[#eef0fb] px-3 py-1 text-xs font-bold text-[#35408e] dark:bg-[#232b52] dark:text-[#ffd41c]">
                      {subject.grade}%
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      </form>
    </div>
  )
}

export function TasksView({ data, searchQuery, onToggleTask, onAddTask, onDeleteTask }) {
  const [filter, setFilter] = useState('all')
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState(data.subjects[0]?.shortName || 'Research')
  const [dueDate, setDueDate] = useState('')

  const query = searchQuery.trim().toLowerCase()
  const filteredTasks = data.tasks.filter((task) => {
    const matchesSearch = query
      ? task.title.toLowerCase().includes(query) || task.subject.toLowerCase().includes(query)
      : true
    const matchesFilter =
      filter === 'all' ? true : filter === 'pending' ? !task.completed : task.completed
    return matchesSearch && matchesFilter
  })

  const completedCount = data.tasks.filter((t) => t.completed).length

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!title.trim()) return
    onAddTask({
      id: `t-${Date.now()}`,
      title: title.trim(),
      subject,
      dueDate: formatTaskDueDate(dueDate),
      completed: false,
    })
    setTitle('')
    setDueDate('')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Tasks</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {completedCount} of {data.tasks.length} tasks completed — updates your dashboard KPI automatically.
          </p>
        </div>

        <div className="flex gap-1.5 rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-100 dark:bg-[#181e38] dark:ring-slate-700">
          {['all', 'pending', 'completed'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-full px-3.5 py-1 text-xs font-semibold capitalize transition-all duration-200 ease-out ${
                filter === tab
                  ? 'bg-gradient-to-r from-[#424fa6] to-[#20275e] text-white shadow-sm dark:from-[#ffd41c] dark:to-[#f2b800] dark:text-[#232b66]'
                  : 'text-slate-600 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#eef0fb] hover:to-[#e2e7fb] hover:text-[#35408e] dark:text-slate-300 dark:hover:from-white/10 dark:hover:to-white/5'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className={`${CARD} grid grid-cols-1 gap-2.5 p-4 sm:flex sm:flex-wrap sm:gap-3`}>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a new assignment or research task..."
          className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-base outline-none focus:border-[#35408e] sm:min-w-52 sm:flex-1 sm:py-2 sm:text-sm dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
        />
        <div className="grid grid-cols-2 gap-2.5 sm:contents">
          <select
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#35408e] sm:w-auto dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
          >
            {data.subjects.map((s) => (
              <option key={s.id} value={s.shortName}>
                {s.shortName}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Task due date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#35408e] sm:w-auto dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-[#35408e] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#262f6d] sm:w-auto sm:py-2 dark:bg-[#ffd41c] dark:text-[#232b66]"
        >
          Add Task
        </button>
      </form>

      <div
        key={filter}
        className={`${CARD} animate-tab-forward divide-y divide-slate-100 dark:divide-slate-700/60`}
      >
        {filteredTasks.length === 0 ? (
          <p className="px-5 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            No tasks assigned yet. Add one above or wait for your administrator to assign tasks.
          </p>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-[#eef0fb]/50 dark:hover:bg-white/5"
            >
              <label className="flex flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => onToggleTask(task.id)}
                  className="h-4 w-4 rounded accent-[#35408e] dark:accent-[#ffd41c]"
                />
                <div>
                  <p
                    className={`text-sm font-medium ${
                      task.completed
                        ? 'text-slate-400 line-through dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {task.subject} •{' '}
                    {!task.dueDate || task.dueDate === 'No due date' ? 'No due date' : `Due ${task.dueDate}`}
                  </p>
                </div>
              </label>
              <div className="flex shrink-0 items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    task.completed
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  }`}
                >
                  {task.completed ? 'Done' : 'Pending'}
                </span>
                {onDeleteTask && (
                  <button
                    type="button"
                    onClick={() => onDeleteTask(task.id)}
                    aria-label={`Delete task ${task.title}`}
                    title="Delete task"
                    className="rounded-lg px-2 py-1 text-xs font-bold text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-300"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  )
}

export function PerformanceInsightsView({ data }) {
  const hasRecordedGrades = data.subjects.some((s) => Number(s.grade || 0) > 0)
  const sorted = [...data.subjects].sort((a, b) => Number(b.grade || 0) - Number(a.grade || 0))
  const topSubject = sorted[0]
  const focusSubject = sorted[sorted.length - 1]
  const recommendations = getMergedRecommendations(data)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Performance Insights</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Strengths, focus areas, and personalized study recommendations.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#35408e]/30 bg-white p-5 shadow-sm dark:border-[#4c59b5] dark:bg-[#181e38]">
          <p className="text-xs font-semibold text-[#35408e] uppercase dark:text-[#ffd41c]">Strongest Subject</p>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
            {hasRecordedGrades ? topSubject?.name : 'Not yet graded'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Current grade:{' '}
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {hasRecordedGrades ? topSubject?.grade : 0}%
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-[#ffd41c] bg-white p-5 shadow-sm dark:border-[#ffd41c]/60 dark:bg-[#181e38]">
          <p className="text-xs font-semibold text-[#b38f00] uppercase dark:text-[#ffd41c]">Needs Extra Focus</p>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white">
            {hasRecordedGrades ? focusSubject?.name : 'Not yet graded'}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Current grade:{' '}
            <span className="font-bold text-slate-800 dark:text-slate-100">
              {hasRecordedGrades ? focusSubject?.grade : 0}%
            </span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className={`${CARD} p-5`}>
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Subject Comparison</h2>
          <SubjectBarChart subjects={data.subjects} />
        </div>
        <div className={`${CARD} p-5`}>
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Personalized Recommendations</h2>
          {recommendations.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">No recommendations yet.</p>
          ) : (
            <ul className="space-y-3">
              {recommendations.map((rec) => (
                <li
                  key={rec.id}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#eef0fb]/70 px-4 py-3 text-sm font-medium text-slate-800 dark:bg-[#11162b] dark:text-slate-100"
                >
                  <span>{rec.text}</span>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {rec.isAuto && (
                      <span className="rounded-full bg-[#35408e]/10 px-2 py-0.5 text-[10px] font-bold text-[#35408e] dark:bg-white/10 dark:text-slate-300">
                        Auto
                      </span>
                    )}
                    <span className="rounded-full bg-[#ffd41c]/30 px-2.5 py-0.5 text-[11px] font-bold text-[#35408e] dark:text-[#ffd41c]">
                      {rec.category}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

export function EngagementAnalyticsView({
  data,
  onLogStudyHours,
  onResetStudyDay,
  onMarkAttendance,
}) {
  const [dayIndex, setDayIndex] = useState(0)
  const [hours, setHours] = useState('1.0')
  const todayKey = getLocalDateKey()
  const [attendanceDate, setAttendanceDate] = useState(todayKey)
  const attendanceLog = Array.isArray(data.attendanceLog) ? data.attendanceLog : []
  const selectedDayRecord = attendanceLog.find((entry) => entry.date === attendanceDate)
  const todayRecord = attendanceLog.find((entry) => entry.date === todayKey)
  const presentDays = attendanceLog.filter((entry) => entry.status === 'present').length
  const totalMarkedDays = attendanceLog.length

  const completedCount = data.tasks.filter((t) => t.completed).length
  const pendingCount = data.tasks.length - completedCount
  const totalStudyHours = data.weeklyEngagement.studyHours.reduce((a, b) => a + b, 0).toFixed(1)

  const handleLogSubmit = (e) => {
    e.preventDefault()
    const num = parseFloat(hours)
    if (Number.isNaN(num) || num <= 0) return
    onLogStudyHours?.(Number(dayIndex), num)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Engagement Analytics</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Daily class attendance check-in, weekly study hours, and task completion ratio.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className={`${CARD} p-3 text-center sm:p-5 sm:text-left`}>
          <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">Study Hours</p>
          <p className="mt-1 text-lg font-bold text-[#35408e] sm:text-2xl dark:text-[#ffd41c]">{totalStudyHours} hrs</p>
        </div>
        <div className={`${CARD} p-3 text-center sm:p-5 sm:text-left`}>
          <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">Attendance</p>
          <p className="mt-1 text-lg font-bold text-slate-900 sm:text-2xl dark:text-white">{data.student.attendanceRate ?? 0}%</p>
          {totalMarkedDays > 0 && (
            <p className="mt-0.5 text-[10px] text-slate-400">
              {presentDays}/{totalMarkedDays} day{totalMarkedDays === 1 ? '' : 's'}
            </p>
          )}
        </div>
        <div className={`${CARD} p-3 text-center sm:p-5 sm:text-left`}>
          <p className="text-[11px] text-slate-500 sm:text-xs dark:text-slate-400">Completion</p>
          <p className="mt-1 text-lg font-bold text-slate-900 sm:text-2xl dark:text-white">
            {Math.round((completedCount / Math.max(1, data.tasks.length)) * 100)}%
          </p>
        </div>
      </div>

      {/* Daily Class Attendance Check-In */}
      <div className={`${CARD} space-y-3 p-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-bold text-[#35408e] sm:text-sm dark:text-[#ffd41c]">
              Class Attendance Check-In
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Mark whether you attended class today or choose a specific date.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-[11px] font-bold ${
              todayRecord?.status === 'present'
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-700'
                : todayRecord?.status === 'absent'
                  ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-800'
                  : 'bg-[#eef0fb] text-[#35408e] dark:bg-[#232b52] dark:text-[#ffd41c]'
            }`}
          >
            {todayRecord?.status === 'present'
              ? "Today: Attended"
              : todayRecord?.status === 'absent'
                ? 'Today: Missed'
                : 'Today: Not marked yet'}
          </span>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex items-center gap-2">
            <label htmlFor="attendance-date-picker" className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Date:
            </label>
            <input
              id="attendance-date-picker"
              type="date"
              max={todayKey}
              value={attendanceDate}
              onChange={(e) => setAttendanceDate(e.target.value || todayKey)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onMarkAttendance?.(attendanceDate, 'present')}
              className={`rounded-xl px-4 py-2 text-xs font-bold shadow-sm transition active:scale-95 sm:py-1.5 ${
                selectedDayRecord?.status === 'present'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-[#ffd41c] text-[#232b66] hover:brightness-95'
              }`}
            >
              {attendanceDate === todayKey
                ? selectedDayRecord?.status === 'present'
                  ? "✓ Attended Today's Class"
                  : "Attended Today's Class"
                : selectedDayRecord?.status === 'present'
                  ? '✓ Attended Class'
                  : 'Mark Attended'}
            </button>

            <button
              type="button"
              onClick={() => onMarkAttendance?.(attendanceDate, 'absent')}
              className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition active:scale-95 sm:py-1.5 ${
                selectedDayRecord?.status === 'absent'
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300 hover:text-rose-600 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-200'
              }`}
            >
              Missed Class
            </button>

            {selectedDayRecord && (
              <button
                type="button"
                onClick={() => onMarkAttendance?.(attendanceDate, null)}
                className="rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {attendanceLog.length > 0 && (
          <div className="flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-700/70">
            {attendanceLog.slice(0, 10).map((entry) => (
              <button
                key={entry.date}
                type="button"
                onClick={() => setAttendanceDate(entry.date)}
                title="Click to edit this day"
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  entry.status === 'present'
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800'
                    : 'bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800'
                }`}
              >
                <span>{formatTaskDueDate(entry.date)}</span>
                <span>• {entry.status === 'present' ? 'Present' : 'Absent'}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleLogSubmit} className={`${CARD} grid grid-cols-1 gap-2.5 p-4 sm:flex sm:flex-wrap sm:items-center sm:gap-3`}>
        <span className="text-xs font-bold text-slate-700 dark:text-slate-200">Log Study Session:</span>
        <div className="flex items-center gap-2">
          <select
            value={dayIndex}
            onChange={(e) => setDayIndex(Number(e.target.value))}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 outline-none focus:border-[#35408e] sm:flex-none sm:py-1.5 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
          >
            {data.weeklyEngagement.labels.map((label, idx) => (
              <option key={label} value={idx}>
                {label}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.5"
            min="0.5"
            max="8"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold outline-none focus:border-[#35408e] sm:w-24 sm:py-1.5 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
          />
          <span className="text-xs text-slate-500 dark:text-slate-400">hrs</span>
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-[#35408e] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#262f6d] sm:w-auto sm:py-1.5 dark:bg-[#ffd41c] dark:text-[#232b66]"
        >
          Add Study Hours
        </button>
        {onResetStudyDay && (
          <button
            type="button"
            onClick={() => onResetStudyDay(Number(dayIndex))}
            className="w-full rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 sm:w-auto sm:py-1.5 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/50"
          >
            Reset Day
          </button>
        )}
      </form>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className={`${CARD} p-5 lg:col-span-2`}>
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Study Hours vs Weekly Target</h2>
          <WeeklyEngagementBarChart weeklyEngagement={data.weeklyEngagement} />
        </div>
        <div className={`${CARD} p-5`}>
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">Task Completion</h2>
          <TaskCompletionDoughnut completedCount={completedCount} pendingCount={pendingCount} />
        </div>
      </div>
    </div>
  )
}

export function AnnouncementsView({ data, searchQuery }) {
  const query = searchQuery.trim().toLowerCase()
  const items = data.announcements.filter((a) =>
    query
      ? a.title.toLowerCase().includes(query) ||
        a.body.toLowerCase().includes(query) ||
        a.tag.toLowerCase().includes(query)
      : true
  )

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Announcements</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">Updates from your NU MOA CT Senior High advisers and teachers.</p>
      </div>
      <div className="space-y-3">
        {items.length === 0 ? (
          <div className={`${CARD} p-6 text-center text-xs text-slate-500 dark:text-slate-400`}>
            No announcements posted yet.
          </div>
        ) : (
          items.map((item) => (
            <article key={item.id} className={`${CARD} p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-[#ffd41c]/30 px-3 py-0.5 text-xs font-bold text-[#35408e] dark:text-[#ffd41c]">
                  {item.tag}
                </span>
                <span className="text-xs text-slate-400">{item.date}</span>
              </div>
              <h2 className="mt-2 text-base font-bold text-slate-900 dark:text-white">{item.title}</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.body}</p>
              <p className="mt-3 text-xs font-medium text-slate-400">Posted by {item.author}</p>
            </article>
          ))
        )}
      </div>
    </div>
  )
}

export function ScheduleView({ data }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Class Schedule</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">Weekly Senior High School timetable.</p>
      </div>
      {data.schedule.length === 0 ? (
        <div className={`${CARD} p-6 text-center text-xs text-slate-500 dark:text-slate-400`}>
          No class schedule configured yet. Your administrator can set up the class timetable.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.schedule.map((slot) => (
            <div key={slot.id} className={`${CARD} p-4`}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold tracking-wide text-[#35408e] uppercase dark:text-[#ffd41c]">
                  {slot.day}
                </span>
                {slot.room && (
                  <span className="rounded-full bg-[#ffd41c]/30 px-2.5 py-0.5 text-xs font-semibold text-[#35408e] dark:text-[#ffd41c]">
                    {slot.room}
                  </span>
                )}
              </div>
              <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{slot.subject}</p>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{slot.time}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function ProfileView({ data }) {
  const { student } = data

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Student Profile</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Your student account details. Click a covered box to reveal or hide it.
        </p>
      </div>

      <div className={`${CARD} p-6`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs text-slate-400">Full Name</p>
            <SpoilerText
              value={student.name}
              className="text-sm font-bold text-slate-900 dark:text-white"
            />
          </div>
          <div>
            <p className="text-xs text-slate-400">School</p>
            <p className="mt-1 text-sm font-bold text-slate-900 dark:text-white">{student.school}</p>
          </div>
          <div>
            <p className="text-xs text-slate-400">Email</p>
            <SpoilerText
              value={student.email}
              className="text-sm font-semibold text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>
      </div>
    </div>
  )
}
