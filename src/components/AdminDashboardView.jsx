import { useEffect, useState } from 'react'
import { ALLOWED_SUBJECTS } from '../data/defaultStudentData'
import { isFirebaseConfigured } from '../firebase'
import {
  ALLOWED_SECTIONS,
  deleteUserAccount,
  isAdminAccount,
  refreshAllUserAccounts,
  sendPasswordResetForEmail,
  subscribeToAllUserAccounts,
  updateUserMetadata,
} from '../services/authService'
import {
  readSchoolConfig,
  refreshAllStudents,
  saveSchoolConfig,
  subscribeToAllStudents,
  subscribeToSchoolConfig,
  updateStudentFields,
} from '../services/studentService'
import { formatTaskDueDate } from '../utils/academicHelpers'
import AdminStudentEditor from './AdminStudentEditor'
import { SubjectBarChart } from './Charts'
import Sidebar from './Sidebar'
import SpoilerText from './SpoilerText'
import ThemeToggle from './ThemeToggle'

const ADMIN_NAV_ITEMS = [
  { id: 'overview', label: 'Admin Overview', icon: 'grid' },
  { id: 'students', label: 'Manage Students', icon: 'users' },
  { id: 'schedule', label: 'Class Schedule', icon: 'calendar' },
  { id: 'accounts', label: 'User Credentials', icon: 'key' },
  { id: 'announcements', label: 'Announcements', icon: 'megaphone' },
  { id: 'admin-profile', label: 'Admin Profile', icon: 'user' },
]

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const CARD = 'rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-slate-700/70 dark:bg-[#181e38]'

function computeAverage(subjects = []) {
  if (subjects.length === 0) return 0
  const total = subjects.reduce((sum, s) => sum + Number(s.grade || 0), 0)
  return Number((total / subjects.length).toFixed(2))
}

function SortArrowIcon({ active, dir }) {
  if (!active) {
    return (
      <svg className="h-3.5 w-3.5 text-slate-400/70" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="m8 9 4-4 4 4" />
        <path d="m16 15-4 4-4-4" />
      </svg>
    )
  }
  return dir === 'asc' ? (
    <svg className="h-3.5 w-3.5 text-[#35408e] dark:text-[#ffd41c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M12 19V5" />
      <path d="m6 11 6-6 6 6" />
    </svg>
  ) : (
    <svg className="h-3.5 w-3.5 text-[#35408e] dark:text-[#ffd41c]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M12 5v14" />
      <path d="m18 13-6 6-6-6" />
    </svg>
  )
}

export default function AdminDashboardView({
  currentUser,
  onLogout,
  onOpenTutorial,
  darkMode,
  onToggleDarkMode,
}) {
  const [activeTab, setActiveTabState] = useState('overview')
  const [tabDirection, setTabDirection] = useState('forward')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const setActiveTab = (nextTab) => {
    if (nextTab === activeTab) return
    const prevIdx = ADMIN_NAV_ITEMS.findIndex((item) => item.id === activeTab)
    const nextIdx = ADMIN_NAV_ITEMS.findIndex((item) => item.id === nextTab)
    setTabDirection(nextIdx >= 0 && prevIdx >= 0 && nextIdx < prevIdx ? 'back' : 'forward')
    setActiveTabState(nextTab)
  }
  const [students, setStudents] = useState([])
  const [accounts, setAccounts] = useState([])
  const [schoolConfig, setSchoolConfig] = useState(() => readSchoolConfig())
  const [selectedId, setSelectedId] = useState('')
  const [sectionFilter, setSectionFilter] = useState('ALL')
  const [sortBy, setSortBy] = useState('name')
  const [studentSearch, setStudentSearch] = useState('')
  const [hideAdmins, setHideAdmins] = useState(false)
  const [accountSort, setAccountSort] = useState({ key: 'name', dir: 'asc' })
  const [isRefreshingAccounts, setIsRefreshingAccounts] = useState(false)
  const [search, setSearch] = useState('')
  const [searchFocused, setSearchFocused] = useState(false)
  const [syncStatus, setSyncStatus] = useState({ mode: 'demo', error: null })
  const [visiblePasswords, setVisiblePasswords] = useState({})
  const [copiedId, setCopiedId] = useState('')
  const [bulkTaskTitle, setBulkTaskTitle] = useState('')
  const [bulkTaskSubject, setBulkTaskSubject] = useState(ALLOWED_SUBJECTS[1].shortName)
  const [bulkTaskDueDate, setBulkTaskDueDate] = useState('')
  const [bulkTaskTarget, setBulkTaskTarget] = useState('ALL')
  const [schedSection, setSchedSection] = useState(ALLOWED_SECTIONS[0])
  const [schedDay, setSchedDay] = useState('Monday')
  const [schedSubject, setSchedSubject] = useState(ALLOWED_SUBJECTS[0].name)
  const [schedTime, setSchedTime] = useState('08:00 AM - 09:30 AM')
  const [announcementTitle, setAnnouncementTitle] = useState('')
  const [announcementBody, setAnnouncementBody] = useState('')
  const [announcementTarget, setAnnouncementTarget] = useState('ALL')
  const [sharedNoteText, setSharedNoteText] = useState('')
  const [sharedNoteTarget, setSharedNoteTarget] = useState('ALL')
  const [saveMessage, setSaveMessage] = useState('')

  useEffect(() => {
    const unsubStudents = subscribeToAllStudents((list) => {
      setStudents(list)
      setSelectedId((prev) => (prev && list.some((s) => s.id === prev) ? prev : list[0]?.id || ''))
    }, setSyncStatus)

    const unsubAccounts = subscribeToAllUserAccounts(setAccounts)
    const unsubSchool = subscribeToSchoolConfig(setSchoolConfig)
    return () => {
      unsubStudents()
      unsubAccounts()
      unsubSchool()
    }
  }, [])

  const query = search.trim().toLowerCase()
  const studentQuery = studentSearch.trim().toLowerCase()

  const filteredStudents = students
    .filter((entry) => {
      const sec = entry.student?.section || '12SHS2510'
      const matchesSection = sectionFilter === 'ALL' || sec === sectionFilter
      const matchesGlobalQuery =
        !query ||
        entry.student?.name?.toLowerCase().includes(query) ||
        entry.student?.email?.toLowerCase().includes(query) ||
        sec.toLowerCase().includes(query)
      const matchesLocalQuery =
        !studentQuery ||
        entry.student?.name?.toLowerCase().includes(studentQuery) ||
        entry.student?.email?.toLowerCase().includes(studentQuery) ||
        entry.student?.studentNumber?.toLowerCase().includes(studentQuery) ||
        sec.toLowerCase().includes(studentQuery)
      return matchesSection && matchesGlobalQuery && matchesLocalQuery
    })
    .sort((a, b) => {
      if (sortBy === 'grade-asc') return computeAverage(a.subjects) - computeAverage(b.subjects)
      if (sortBy === 'grade-desc') return computeAverage(b.subjects) - computeAverage(a.subjects)
      if (sortBy === 'attendance-asc') {
        return Number(a.student?.attendanceRate || 0) - Number(b.student?.attendanceRate || 0)
      }
      return (a.student?.name || '').localeCompare(b.student?.name || '')
    })

  const filteredAccounts = accounts
    .filter((acc) => {
      if (hideAdmins && isAdminAccount(acc)) return false
      const sec = acc.section || (isAdminAccount(acc) ? 'Admin' : '12SHS2510')
      const matchesSection = sectionFilter === 'ALL' || sec === sectionFilter
      const matchesQuery =
        !query ||
        acc.name?.toLowerCase().includes(query) ||
        acc.email?.toLowerCase().includes(query) ||
        sec.toLowerCase().includes(query) ||
        acc.role?.toLowerCase().includes(query)
      return matchesSection && matchesQuery
    })
    .sort((a, b) => {
      const getVal = (acc) => {
        if (accountSort.key === 'section') {
          return acc.section || (isAdminAccount(acc) ? 'Admin' : '12SHS2510')
        }
        if (accountSort.key === 'role') return acc.role || 'student'
        if (accountSort.key === 'email') return acc.email || ''
        return acc.name || ''
      }
      const primary = getVal(a).localeCompare(getVal(b), undefined, { sensitivity: 'base' })
      const diff = primary !== 0 ? primary : (a.name || '').localeCompare(b.name || '')
      return accountSort.dir === 'desc' ? -diff : diff
    })

  const selectedStudent =
    filteredStudents.find((s) => s.id === selectedId) || filteredStudents[0] || null

  const selectedIndex = filteredStudents.findIndex((s) => s.id === selectedStudent?.id)

  const overallAvg =
    students.length > 0
      ? (
          students.reduce((sum, s) => sum + computeAverage(s.subjects), 0) /
          students.length
        ).toFixed(2)
      : '0.00'

  const avgAttendance =
    students.length > 0
      ? Math.round(
          students.reduce((sum, s) => sum + Number(s.student?.attendanceRate || 0), 0) /
            students.length
        )
      : 0

  const sectionCounts = ALLOWED_SECTIONS.map((sec) => ({
    section: sec,
    count: students.filter((s) => (s.student?.section || '12SHS2510') === sec).length,
  }))

  const runAdminAction = async (fn, successMsg) => {
    try {
      await fn()
      if (successMsg) setSaveMessage(successMsg)
    } catch (err) {
      setSaveMessage(`Error: ${err.message || 'Could not save changes.'}`)
    }
  }

  const handleSaveStudentInfo = async (studentId, payload) => {
    await runAdminAction(async () => {
      await updateStudentFields(studentId, payload)
      if (payload.student) {
        try {
          await updateUserMetadata(studentId, {
            name: payload.student.name,
            section: payload.student.section,
          })
        } catch {
          // Ignore if owner-only Firestore rules block cross-user metadata writes.
        }
      }
    }, `Saved updates for ${payload.student?.name || 'student'}.`)
  }

  const handleAddTaskForStudent = async (studentId, newTask) => {
    const target = students.find((s) => s.id === studentId)
    if (!target) return
    const updatedTasks = [newTask, ...(target.tasks || [])]
    await runAdminAction(
      () => updateStudentFields(studentId, { tasks: updatedTasks }),
      `Assigned "${newTask.title}" to ${target.student?.name}.`
    )
  }

  const handleToggleStudentTask = async (studentId, taskId) => {
    const target = students.find((s) => s.id === studentId)
    if (!target) return
    const updatedTasks = (target.tasks || []).map((t) =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    )
    await runAdminAction(() => updateStudentFields(studentId, { tasks: updatedTasks }))
  }

  const handleDeleteStudentTask = async (studentId, taskId) => {
    const target = students.find((s) => s.id === studentId)
    if (!target) return
    const updatedTasks = (target.tasks || []).filter((t) => t.id !== taskId)
    await runAdminAction(
      () => updateStudentFields(studentId, { tasks: updatedTasks }),
      `Removed task from ${target.student?.name}.`
    )
  }

  const handleSaveWeeklyEngagement = async (studentId, weeklyEngagement) => {
    const target = students.find((s) => s.id === studentId)
    await runAdminAction(
      () => updateStudentFields(studentId, { weeklyEngagement }),
      `Updated weekly study hours for ${target?.student?.name || 'student'}.`
    )
  }

  const handleAddRecommendation = async (studentId, text) => {
    const target = students.find((s) => s.id === studentId)
    if (!target || !text.trim()) return
    const updatedRecs = [
      {
        id: `rec-${Date.now()}`,
        text: text.trim(),
        category: 'Admin Note',
        priority: 'High',
      },
      ...(target.recommendations || []),
    ]
    await runAdminAction(
      () => updateStudentFields(studentId, { recommendations: updatedRecs }),
      `Added recommendation for ${target.student?.name}.`
    )
  }

  const handleDeleteRecommendation = async (studentId, recId) => {
    const target = students.find((s) => s.id === studentId)
    if (!target) return
    const updatedRecs = (target.recommendations || []).filter((r) => r.id !== recId)
    await runAdminAction(() => updateStudentFields(studentId, { recommendations: updatedRecs }))
  }

  const handleBroadcastNote = async (e) => {
    e.preventDefault()
    if (!sharedNoteText.trim()) return
    const tag = sharedNoteTarget === 'ALL' ? 'All Sections' : sharedNoteTarget
    const newNote = {
      id: `note-${Date.now()}`,
      text: sharedNoteText.trim(),
      category: tag,
      priority: 'Normal',
      tag,
    }
    const nextSchool = {
      ...schoolConfig,
      notes: [newNote, ...(schoolConfig.notes || [])],
    }
    await runAdminAction(
      async () => {
        await saveSchoolConfig(nextSchool)
        setSchoolConfig(nextSchool)
        setSharedNoteText('')
      },
      sharedNoteTarget === 'ALL'
        ? 'Shared note posted for all students (including future sign-ups)!'
        : `Class note posted for section ${sharedNoteTarget}!`
    )
  }

  const handleDeleteSharedNote = async (noteId) => {
    const nextSchool = {
      ...schoolConfig,
      notes: (schoolConfig.notes || []).filter((n) => n.id !== noteId),
    }
    await runAdminAction(async () => {
      await saveSchoolConfig(nextSchool)
      setSchoolConfig(nextSchool)
    }, 'Class note removed.')
  }

  const handleBulkAssignTask = async (e) => {
    e.preventDefault()
    if (!bulkTaskTitle.trim()) return

    const targets =
      bulkTaskTarget === 'ALL'
        ? students
        : students.filter((s) => (s.student?.section || '12SHS2510') === bulkTaskTarget)

    if (targets.length === 0) return

    const baseId = Date.now()
    const titleText = bulkTaskTitle.trim()
    await runAdminAction(async () => {
      await Promise.all(
        targets.map((entry, idx) =>
          updateStudentFields(entry.id, {
            tasks: [
              {
                id: `t-bulk-${baseId}-${idx}`,
                title: titleText,
                subject: bulkTaskSubject,
                dueDate: formatTaskDueDate(bulkTaskDueDate),
                completed: false,
              },
              ...(entry.tasks || []),
            ],
          })
        )
      )
      setBulkTaskTitle('')
      setBulkTaskDueDate('')
    }, `Assigned "${titleText}" to ${targets.length} student${targets.length === 1 ? '' : 's'} (${bulkTaskTarget === 'ALL' ? 'All Sections' : bulkTaskTarget}).`)
  }

  const handleAddScheduleSlot = async (e) => {
    e.preventDefault()
    if (!schedTime.trim()) return

    const newSlot = {
      id: `sch-${Date.now()}`,
      day: schedDay,
      subject: schedSubject,
      time: schedTime.trim(),
    }

    const sectionsToUpdate = schedSection === 'ALL' ? ALLOWED_SECTIONS : [schedSection]
    const nextSchedules = { ...schoolConfig.schedules }
    sectionsToUpdate.forEach((sec) => {
      nextSchedules[sec] = [...(nextSchedules[sec] || []), newSlot]
    })
    const nextSchool = { ...schoolConfig, schedules: nextSchedules }

    const targets =
      schedSection === 'ALL'
        ? students
        : students.filter((s) => (s.student?.section || '12SHS2510') === schedSection)

    await runAdminAction(
      async () => {
        await saveSchoolConfig(nextSchool)
        setSchoolConfig(nextSchool)
        await Promise.all(
          targets.map((entry) =>
            updateStudentFields(entry.id, {
              schedule: nextSchedules[entry.student?.section || '12SHS2510'] || [],
            })
          )
        )
      },
      `Added ${schedSubject} (${schedDay}) to ${
        schedSection === 'ALL' ? 'all sections' : schedSection
      }.`
    )
  }

  const handleRemoveScheduleSlot = async (targetSection, slotId) => {
    const nextSlots = (schoolConfig.schedules[targetSection] || []).filter(
      (item) => item.id !== slotId
    )
    const nextSchool = {
      ...schoolConfig,
      schedules: { ...schoolConfig.schedules, [targetSection]: nextSlots },
    }
    const targets = students.filter(
      (s) => (s.student?.section || '12SHS2510') === targetSection
    )
    await runAdminAction(async () => {
      await saveSchoolConfig(nextSchool)
      setSchoolConfig(nextSchool)
      await Promise.all(
        targets.map((entry) => updateStudentFields(entry.id, { schedule: nextSlots }))
      )
    }, `Removed schedule entry from ${targetSection}.`)
  }

  const handleClearSectionSchedule = async (targetSection) => {
    const nextSchool = {
      ...schoolConfig,
      schedules: { ...schoolConfig.schedules, [targetSection]: [] },
    }
    const targets = students.filter(
      (s) => (s.student?.section || '12SHS2510') === targetSection
    )
    await runAdminAction(async () => {
      await saveSchoolConfig(nextSchool)
      setSchoolConfig(nextSchool)
      await Promise.all(
        targets.map((entry) => updateStudentFields(entry.id, { schedule: [] }))
      )
    }, `Cleared schedule for ${targetSection}.`)
  }

  const handleBroadcastAnnouncement = async (e) => {
    e.preventDefault()
    if (!announcementTitle.trim() || !announcementBody.trim()) return
    const newAnn = {
      id: `ann-${Date.now()}`,
      title: announcementTitle.trim(),
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }),
      author: currentUser.name || 'NU MOA CT Admin',
      body: announcementBody.trim(),
      tag: announcementTarget === 'ALL' ? 'All Sections' : announcementTarget,
    }

    const nextSchool = {
      ...schoolConfig,
      announcements: [newAnn, ...(schoolConfig.announcements || [])],
    }

    const targets =
      announcementTarget === 'ALL'
        ? students
        : students.filter((s) => (s.student?.section || '12SHS2510') === announcementTarget)

    await runAdminAction(async () => {
      await saveSchoolConfig(nextSchool)
      setSchoolConfig(nextSchool)
      await Promise.all(
        targets.map((entry) =>
          updateStudentFields(entry.id, {
            announcements: [newAnn, ...(entry.announcements || [])],
          })
        )
      )
      setAnnouncementTitle('')
      setAnnouncementBody('')
    }, announcementTarget === 'ALL' ? 'Announcement published to all students!' : `Announcement published to section ${announcementTarget}!`)
  }

  const handleDeleteAnnouncement = async (annId) => {
    const nextAnnouncements = (schoolConfig.announcements || []).filter((a) => a.id !== annId)
    const nextSchool = { ...schoolConfig, announcements: nextAnnouncements }
    await runAdminAction(async () => {
      await saveSchoolConfig(nextSchool)
      setSchoolConfig(nextSchool)
      await Promise.all(
        students.map((entry) =>
          updateStudentFields(entry.id, {
            announcements: (entry.announcements || []).filter((a) => a.id !== annId),
          })
        )
      )
    }, 'Announcement removed.')
  }

  const togglePasswordVisibility = (uid) => {
    setVisiblePasswords((prev) => ({ ...prev, [uid]: !prev[uid] }))
  }

  const copyCredentials = async (acc) => {
    const pw = !isFirebaseConfigured && acc.password ? acc.password : '(Protected by Firebase Auth)'
    const text = `Email: ${acc.email} | Password: ${pw}`
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(acc.uid)
      setTimeout(() => setCopiedId(''), 1800)
    } catch {
      // Ignore clipboard failures in restricted environments.
    }
  }

  const handleSendPasswordReset = async (acc) => {
    await runAdminAction(
      () => sendPasswordResetForEmail(acc.email),
      `Password reset email sent to ${acc.email}.`
    )
  }

  const handleDeleteAccount = async (acc) => {
    if (!acc || acc.uid === currentUser.uid) return
    if (isAdminAccount(acc)) {
      setSaveMessage('Error: Administrator accounts cannot be deleted.')
      return
    }
    const confirmed = window.confirm(
      `Delete account for ${acc.name} (${acc.email})? This removes their profile and student records from the portal.`
    )
    if (!confirmed) return
    await runAdminAction(async () => {
      await deleteUserAccount(acc.uid)
      setAccounts((prev) => prev.filter((a) => a.uid !== acc.uid))
      setStudents((prev) => prev.filter((s) => s.id !== acc.uid))
    }, `Deleted account for ${acc.name}.`)
  }

  const handleDeleteStudentRecord = async (entry) => {
    if (!entry?.id) return
    if (isAdminAccount(entry.student)) {
      setSaveMessage('Error: Administrator accounts cannot be deleted.')
      return
    }
    const label = entry.student?.name || entry.student?.email || entry.id
    const confirmed = window.confirm(
      `Delete student "${label}"? This removes their student record and portal account.`
    )
    if (!confirmed) return
    await runAdminAction(async () => {
      await deleteUserAccount(entry.id)
      setStudents((prev) => prev.filter((s) => s.id !== entry.id))
      setAccounts((prev) => prev.filter((a) => a.uid !== entry.id))
    }, `Deleted student record for ${label}.`)
  }

  const handleRefreshAccounts = async () => {
    setIsRefreshingAccounts(true)
    try {
      const [freshAccounts, freshStudents] = await Promise.all([
        refreshAllUserAccounts(),
        refreshAllStudents(),
      ])
      setAccounts(freshAccounts)
      setStudents(freshStudents)
      setSaveMessage('Refreshed user credentials and student records.')
    } catch (err) {
      setSaveMessage(`Error: ${err.message || 'Could not refresh accounts.'}`)
    } finally {
      setIsRefreshingAccounts(false)
    }
  }

  const toggleAccountSort = (key) => {
    setAccountSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: 'asc' }
    )
  }

  const renderSectionFilterPills = () => (
    <div className="flex flex-wrap gap-1.5 rounded-full bg-white p-1 shadow-sm ring-1 ring-slate-100 dark:bg-[#181e38] dark:ring-slate-700">
      {['ALL', ...ALLOWED_SECTIONS].map((sec) => (
        <button
          key={sec}
          type="button"
          onClick={() => setSectionFilter(sec)}
          className={`rounded-full px-3.5 py-1 text-xs font-bold transition-all duration-200 ease-out ${
            sectionFilter === sec
              ? 'bg-gradient-to-r from-[#424fa6] to-[#20275e] text-white shadow-sm dark:from-[#ffd41c] dark:to-[#f2b800] dark:text-[#232b66]'
              : 'text-slate-600 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#eef0fb] hover:to-[#e2e7fb] hover:text-[#35408e] dark:text-slate-300 dark:hover:from-white/10 dark:hover:to-white/5'
          }`}
        >
          {sec === 'ALL' ? 'All Sections' : sec}
        </button>
      ))}
    </div>
  )

  const renderTabContent = () => {
    switch (activeTab) {
      case 'students':
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">Manage Students</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Bulk-assign tasks to whole sections or step through students to edit grades and tasks.
                </p>
              </div>
              {renderSectionFilterPills()}
            </div>

            {/* Bulk Assign Task to Section / All Students */}
            <form
              onSubmit={handleBulkAssignTask}
              className={`${CARD} grid grid-cols-1 gap-2.5 p-4 md:grid-cols-12`}
            >
              <div className="flex items-center text-xs font-bold text-[#35408e] md:col-span-12 dark:text-[#ffd41c]">
                Assign Task to Multiple Students (12SHS2510 / 12SHS2509)
              </div>
              <input
                type="text"
                required
                value={bulkTaskTitle}
                onChange={(e) => setBulkTaskTitle(e.target.value)}
                placeholder="e.g. Submit Chapter 3 Revised Draft"
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#35408e] md:col-span-4 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
              />
              <select
                value={bulkTaskSubject}
                onChange={(e) => setBulkTaskSubject(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#35408e] md:col-span-2 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
              >
                {ALLOWED_SUBJECTS.map((s) => (
                  <option key={s.id} value={s.shortName}>
                    {s.shortName}
                  </option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Bulk task due date"
                value={bulkTaskDueDate}
                onChange={(e) => setBulkTaskDueDate(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#35408e] md:col-span-2 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
              />
              <select
                value={bulkTaskTarget}
                onChange={(e) => setBulkTaskTarget(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#35408e] md:col-span-2 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
              >
                <option value="ALL">All Students ({students.length})</option>
                {ALLOWED_SECTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} Only
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="rounded-xl bg-[#ffd41c] px-4 py-2 text-xs font-bold text-[#232b66] hover:brightness-95 md:col-span-2"
              >
                Assign Bulk Task
              </button>
            </form>

            {/* Broadcast Class / All-Sections Note */}
            <div className={`${CARD} space-y-3 p-4`}>
              <form onSubmit={handleBroadcastNote} className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                <div className="flex items-center justify-between text-xs font-bold text-[#35408e] md:col-span-12 dark:text-[#ffd41c]">
                  <span>Post Note to All Students or Specific Section</span>
                  <span className="text-[11px] font-medium text-slate-400">
                    New sign-ups automatically inherit notes matching their section
                  </span>
                </div>
                <input
                  type="text"
                  required
                  value={sharedNoteText}
                  onChange={(e) => setSharedNoteText(e.target.value)}
                  placeholder="e.g. Bring scientific calculators for Finite Mathematics tomorrow."
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#35408e] md:col-span-8 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                />
                <select
                  value={sharedNoteTarget}
                  onChange={(e) => setSharedNoteTarget(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#35408e] md:col-span-2 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                >
                  <option value="ALL">All Sections</option>
                  {ALLOWED_SECTIONS.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec} Only
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="rounded-xl bg-[#35408e] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#262f6d] md:col-span-2 dark:bg-[#ffd41c] dark:text-[#232b66]"
                >
                  Post Note
                </button>
              </form>

              {(schoolConfig.notes || []).length > 0 && (
                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-700/70">
                  {(schoolConfig.notes || []).map((note) => (
                    <div
                      key={note.id}
                      className="flex items-center gap-2 rounded-full bg-[#eef0fb] py-1 pr-2 pl-3 text-xs text-slate-800 dark:bg-[#11162b] dark:text-slate-200"
                    >
                      <span className="rounded-full bg-[#ffd41c]/40 px-2 py-0.5 text-[10px] font-bold text-[#35408e] dark:text-[#ffd41c]">
                        {note.tag || note.category}
                      </span>
                      <span>{note.text}</span>
                      <button
                        type="button"
                        onClick={() => handleDeleteSharedNote(note.id)}
                        aria-label="Remove shared note"
                        className="rounded-full px-1 font-bold text-slate-400 hover:text-rose-600"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className={`${CARD} p-5 lg:col-span-5`}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Students ({filteredStudents.length})
                  </h2>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sort students"
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-200"
                  >
                    <option value="name">Sort: Name (A–Z)</option>
                    <option value="grade-asc">Sort: Lowest Grade</option>
                    <option value="grade-desc">Sort: Highest Grade</option>
                    <option value="attendance-asc">Sort: Lowest Attendance</option>
                  </select>
                </div>

                <div className="relative mb-3">
                  <svg
                    className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Search student by name..."
                    aria-label="Search student by name"
                    className="w-full rounded-xl border border-slate-200 bg-[#f5f6fb] py-2 pr-8 pl-8 text-xs text-slate-800 placeholder-slate-400 transition outline-none focus:border-[#35408e] focus:bg-white dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100 dark:focus:border-[#ffd41c]"
                  />
                  {studentSearch && (
                    <button
                      type="button"
                      onClick={() => setStudentSearch('')}
                      aria-label="Clear student search"
                      className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full px-1 text-xs font-bold text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      ×
                    </button>
                  )}
                </div>

                <div className="max-h-64 space-y-2 overflow-y-auto pr-1 lg:max-h-[540px]">
                  {filteredStudents.length === 0 ? (
                    <div className="rounded-xl bg-[#f5f6fb] p-4 text-center text-xs text-slate-500 dark:bg-[#11162b] dark:text-slate-400">
                      <p>
                        {studentQuery || query
                          ? 'No students match your search.'
                          : 'No students registered yet. Students appear here once they sign up.'}
                      </p>
                      {syncStatus.mode !== 'firestore' && students.length === 0 && (
                        <p className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                          Running in Local Demo Mode: student records are stored only in the browser where they signed up. Connect Firebase &amp; deploy <code>firestore.rules</code> so all admins share live records.
                        </p>
                      )}
                    </div>
                  ) : (
                    filteredStudents.map((entry) => {
                    const isSelected = selectedStudent?.id === entry.id
                    const pendingTasks = (entry.tasks || []).filter((t) => !t.completed).length
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setSelectedId(entry.id)}
                        className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-left transition ${
                          isSelected
                            ? 'bg-[#35408e] text-white shadow-sm'
                            : 'bg-[#f5f6fb] text-slate-800 hover:bg-[#eef0fb] dark:bg-[#11162b] dark:text-slate-200 dark:hover:bg-[#232b52]'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate text-sm font-bold">{entry.student?.name}</p>
                          <p
                            className={`truncate text-[11px] ${
                              isSelected ? 'text-white/80' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {entry.student?.section || '12SHS2510'} • {entry.student?.attendanceRate ?? 0}% att •{' '}
                            {pendingTasks} pending
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                            isSelected
                              ? 'bg-[#ffd41c] text-[#232b66]'
                              : 'bg-white text-[#35408e] dark:bg-[#181e38] dark:text-[#ffd41c]'
                          }`}
                        >
                          {computeAverage(entry.subjects)}
                        </span>
                      </button>
                    )
                  })
                  )}
                </div>
              </section>

              <section className={`${CARD} p-5 lg:col-span-7`}>
                <AdminStudentEditor
                  key={selectedStudent?.id || 'empty'}
                  studentRecord={selectedStudent}
                  onSaveStudentInfo={handleSaveStudentInfo}
                  onDeleteStudent={handleDeleteStudentRecord}
                  onAddTask={handleAddTaskForStudent}
                  onToggleTask={handleToggleStudentTask}
                  onDeleteTask={handleDeleteStudentTask}
                  onSaveWeeklyEngagement={handleSaveWeeklyEngagement}
                  onAddRecommendation={handleAddRecommendation}
                  onDeleteRecommendation={handleDeleteRecommendation}
                  onPrevStudent={() => {
                    if (selectedIndex > 0) setSelectedId(filteredStudents[selectedIndex - 1].id)
                  }}
                  onNextStudent={() => {
                    if (selectedIndex >= 0 && selectedIndex < filteredStudents.length - 1) {
                      setSelectedId(filteredStudents[selectedIndex + 1].id)
                    }
                  }}
                  hasPrev={selectedIndex > 0}
                  hasNext={selectedIndex >= 0 && selectedIndex < filteredStudents.length - 1}
                />
              </section>
            </div>
          </div>
        )

      case 'schedule': {
        const previewSection = schedSection === 'ALL' ? ALLOWED_SECTIONS[0] : schedSection
        const currentSlots = schoolConfig.schedules?.[previewSection] || []

        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                Configure Class Schedule
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Add or remove class timetable slots for sections 12SHS2510 and 12SHS2509.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <form
                onSubmit={handleAddScheduleSlot}
                className={`${CARD} space-y-3 p-5 lg:col-span-5`}
              >
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Add Schedule Slot
                </h2>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Target Section
                  </label>
                  <select
                    value={schedSection}
                    onChange={(e) => setSchedSection(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                  >
                    {ALLOWED_SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                    <option value="ALL">Both Sections (12SHS2510 &amp; 12SHS2509)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Subject
                  </label>
                  <select
                    value={schedSubject}
                    onChange={(e) => setSchedSubject(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                  >
                    {ALLOWED_SUBJECTS.map((subj) => (
                      <option key={subj.id} value={subj.name}>
                        {subj.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Day
                  </label>
                  <select
                    value={schedDay}
                    onChange={(e) => setSchedDay(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                  >
                    {DAYS_OF_WEEK.map((day) => (
                      <option key={day} value={day}>
                        {day}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Time
                  </label>
                  <input
                    type="text"
                    required
                    value={schedTime}
                    onChange={(e) => setSchedTime(e.target.value)}
                    placeholder="e.g. 08:00 AM - 09:30 AM"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#35408e] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#262f6d] dark:bg-[#ffd41c] dark:text-[#232b66]"
                >
                  Add to Schedule
                </button>
              </form>

              <section className={`${CARD} p-5 lg:col-span-7`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      {previewSection} Timetable ({currentSlots.length} slots)
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Switch target section on the left to preview or edit each section.
                    </p>
                  </div>
                  {currentSlots.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleClearSectionSchedule(previewSection)}
                      className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/50"
                    >
                      Clear {previewSection}
                    </button>
                  )}
                </div>

                {currentSlots.length === 0 ? (
                  <p className="rounded-xl bg-[#f5f6fb] p-6 text-center text-xs text-slate-500 dark:bg-[#11162b] dark:text-slate-400">
                    No schedule slots configured for {previewSection} yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {currentSlots.map((slot) => (
                      <div
                        key={slot.id}
                        className="flex items-start justify-between gap-2 rounded-xl bg-[#f5f6fb] p-3.5 dark:bg-[#11162b]"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-bold text-[#35408e] uppercase dark:text-[#ffd41c]">
                              {slot.day}
                            </span>
                            {slot.room && (
                              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#181e38] dark:text-slate-300">
                                {slot.room}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs font-bold text-slate-900 dark:text-white">
                            {slot.subject}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {slot.time}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveScheduleSlot(previewSection, slot.id)}
                          aria-label="Remove slot"
                          className="rounded-lg px-2 py-0.5 text-xs font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        )
      }

      case 'accounts':
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">User Credentials</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  View registered emails, sections, roles, and passwords across all accounts.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRefreshAccounts}
                  disabled={isRefreshingAccounts}
                  title="Refresh accounts list"
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-[#35408e] shadow-sm ring-1 ring-slate-200/80 transition hover:bg-[#eef0fb] disabled:opacity-60 dark:bg-[#181e38] dark:text-[#ffd41c] dark:ring-slate-700 dark:hover:bg-[#232b52]"
                >
                  <svg
                    className={`h-3.5 w-3.5 ${isRefreshingAccounts ? 'animate-spin' : ''}`}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                  >
                    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                    <path d="M21 3v6h-6" />
                  </svg>
                  <span>{isRefreshingAccounts ? 'Refreshing...' : 'Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setHideAdmins((prev) => !prev)}
                  aria-pressed={hideAdmins}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold shadow-sm transition ${
                    hideAdmins
                      ? 'bg-[#35408e] text-white dark:bg-[#ffd41c] dark:text-[#232b66]'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200/80 hover:bg-[#eef0fb] hover:text-[#35408e] dark:bg-[#181e38] dark:text-slate-200 dark:ring-slate-700 dark:hover:bg-[#232b52]'
                  }`}
                >
                  <span>{hideAdmins ? 'Admins Hidden' : 'Hide Admins'}</span>
                </button>
                {renderSectionFilterPills()}
              </div>
            </div>

            {isFirebaseConfigured && (
              <div className="rounded-2xl border border-[#ffd41c] bg-[#fff9dc] px-4 py-3 text-xs text-[#35408e] dark:border-[#ffd41c]/50 dark:bg-[#272318] dark:text-[#ffd41c]">
                <strong>Firebase Security:</strong> Passwords are encrypted and hashed on Google
                servers (never stored in plaintext). Use <strong>Reset Email</strong> if a student
                or admin forgets their password.
              </div>
            )}

            {/* Mobile Sort Controls + Account Cards */}
            <div className="space-y-3 sm:hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: 'name', label: 'Name' },
                  { key: 'section', label: 'Section' },
                  { key: 'role', label: 'Role' },
                  { key: 'email', label: 'Email' },
                ].map((col) => {
                  const isActive = accountSort.key === col.key
                  return (
                    <button
                      key={col.key}
                      type="button"
                      onClick={() => toggleAccountSort(col.key)}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        isActive
                          ? 'bg-[#eef0fb] text-[#35408e] ring-1 ring-[#35408e]/30 dark:bg-[#232b52] dark:text-[#ffd41c] dark:ring-[#ffd41c]/40'
                          : 'bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-[#181e38] dark:text-slate-300 dark:ring-slate-700'
                      }`}
                    >
                      <span>{col.label}</span>
                      <SortArrowIcon active={isActive} dir={accountSort.dir} />
                    </button>
                  )
                })}
              </div>

              {filteredAccounts.map((acc) => {
                const rawPassword = !isFirebaseConfigured ? (acc.password || '') : ''
                const isShown = Boolean(visiblePasswords[acc.uid])
                return (
                  <div key={acc.uid} className={`${CARD} space-y-2.5 p-4 text-xs`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white">{acc.name}</p>
                        <p className="truncate font-mono text-[11px] text-slate-500 dark:text-slate-400">{acc.email}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full bg-[#eef0fb] px-2 py-0.5 text-[10px] font-bold text-[#35408e] dark:bg-[#232b52] dark:text-[#ffd41c]">
                          {acc.section || '12SHS2510'}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold capitalize ${
                            acc.role === 'admin'
                              ? 'bg-[#ffd41c] text-[#232b66]'
                              : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {acc.role}
                        </span>
                      </div>
                    </div>

                    <div className="text-[11px]">
                      {rawPassword ? (
                        <span className="font-mono text-slate-700 dark:text-slate-200">
                          {isShown ? rawPassword : '••••••••'}
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400">Protected by Firebase Auth</span>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2 dark:border-slate-700/70">
                      {rawPassword && (
                        <button
                          type="button"
                          onClick={() => togglePasswordVisibility(acc.uid)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                        >
                          {isShown ? 'Hide' : 'Show'}
                        </button>
                      )}
                      {isFirebaseConfigured && (
                        <button
                          type="button"
                          onClick={() => handleSendPasswordReset(acc)}
                          className="rounded-lg border border-[#35408e]/30 px-2.5 py-1 text-[11px] font-semibold text-[#35408e] dark:border-slate-600 dark:text-[#ffd41c]"
                        >
                          Reset Email
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => copyCredentials(acc)}
                        className="rounded-lg bg-[#35408e] px-2.5 py-1 text-[11px] font-semibold text-white dark:bg-[#ffd41c] dark:text-[#232b66]"
                      >
                        {copiedId === acc.uid ? 'Copied!' : 'Copy'}
                      </button>
                      {isAdminAccount(acc) ? (
                        <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-400 dark:border-slate-700 dark:text-slate-500">
                          Protected
                        </span>
                      ) : (
                        acc.uid !== currentUser.uid && (
                          <button
                            type="button"
                            onClick={() => handleDeleteAccount(acc)}
                            className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:border-rose-800 dark:text-rose-300"
                          >
                            Delete
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )
              })}
            </div>

            <div className={`${CARD} hidden overflow-x-auto sm:block`}>
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-[#f5f6fb] text-[11px] font-bold tracking-wide text-slate-500 uppercase dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-400">
                  <tr>
                    {[
                      { key: 'name', label: 'Name' },
                      { key: 'section', label: 'Section' },
                      { key: 'role', label: 'Role' },
                      { key: 'email', label: 'Email' },
                    ].map((col) => {
                      const isActive = accountSort.key === col.key
                      return (
                        <th key={col.key} className="px-5 py-3.5">
                          <button
                            type="button"
                            onClick={() => toggleAccountSort(col.key)}
                            className={`inline-flex items-center gap-1.5 font-bold uppercase transition hover:text-[#35408e] dark:hover:text-[#ffd41c] ${
                              isActive ? 'text-[#35408e] dark:text-[#ffd41c]' : ''
                            }`}
                          >
                            <span>{col.label}</span>
                            <SortArrowIcon active={isActive} dir={accountSort.dir} />
                          </button>
                        </th>
                      )
                    })}
                    <th className="px-5 py-3.5">Password</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {filteredAccounts.map((acc) => {
                    const rawPassword = !isFirebaseConfigured ? (acc.password || '') : ''
                    const isShown = Boolean(visiblePasswords[acc.uid])
                    return (
                      <tr key={acc.uid} className="hover:bg-[#f5f6fb]/60 dark:hover:bg-white/5">
                        <td className="px-5 py-3.5 font-bold text-slate-900 dark:text-white">{acc.name}</td>
                        <td className="px-5 py-3.5">
                          <span className="rounded-full bg-[#eef0fb] px-2.5 py-0.5 font-bold text-[#35408e] dark:bg-[#232b52] dark:text-[#ffd41c]">
                            {acc.section || '12SHS2510'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-bold capitalize ${
                              acc.role === 'admin'
                                ? 'bg-[#ffd41c] text-[#232b66]'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {acc.role}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 font-mono text-slate-700 dark:text-slate-300">{acc.email}</td>
                        <td className="px-5 py-3.5 font-mono text-slate-800 dark:text-slate-200">
                          {rawPassword ? (
                            isShown ? rawPassword : '••••••••'
                          ) : (
                            <span className="font-sans text-emerald-600 dark:text-emerald-400">
                              Protected by Firebase Auth
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {rawPassword && (
                              <button
                                type="button"
                                onClick={() => togglePasswordVisibility(acc.uid)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-[#35408e] hover:text-[#35408e] dark:border-slate-700 dark:text-slate-200 dark:hover:border-[#ffd41c] dark:hover:text-[#ffd41c]"
                              >
                                {isShown ? 'Hide' : 'Show'}
                              </button>
                            )}
                            {isFirebaseConfigured && (
                              <button
                                type="button"
                                onClick={() => handleSendPasswordReset(acc)}
                                className="rounded-lg border border-[#35408e]/30 px-2.5 py-1 text-[11px] font-semibold text-[#35408e] hover:bg-[#eef0fb] dark:border-slate-600 dark:text-[#ffd41c] dark:hover:bg-[#232b52]"
                              >
                                Reset Email
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => copyCredentials(acc)}
                              className="rounded-lg bg-[#35408e] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#262f6d] dark:bg-[#ffd41c] dark:text-[#232b66]"
                            >
                              {copiedId === acc.uid ? 'Copied!' : 'Copy'}
                            </button>
                            {isAdminAccount(acc) ? (
                              <span className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-400 dark:border-slate-700 dark:text-slate-500">
                                Protected
                              </span>
                            ) : (
                              acc.uid !== currentUser.uid && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAccount(acc)}
                                  className="rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300 dark:hover:bg-rose-950/50"
                                >
                                  Delete
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )

      case 'announcements': {
        const allAnnouncements = schoolConfig.announcements || []

        return (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <section className={`${CARD} p-5 lg:col-span-5`}>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white">Publish Announcement</h1>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Send updates to all students or a specific section.
              </p>

              <form onSubmit={handleBroadcastAnnouncement} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Target Section
                  </label>
                  <select
                    value={announcementTarget}
                    onChange={(e) => setAnnouncementTarget(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                  >
                    <option value="ALL">All Sections (12SHS2510 &amp; 12SHS2509)</option>
                    {ALLOWED_SECTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} Only
                      </option>
                    ))}
                  </select>
                </div>

                <input
                  type="text"
                  required
                  value={announcementTitle}
                  onChange={(e) => setAnnouncementTitle(e.target.value)}
                  placeholder="Announcement title"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                />
                <textarea
                  rows={4}
                  required
                  value={announcementBody}
                  onChange={(e) => setAnnouncementBody(e.target.value)}
                  placeholder="Write a notice for students..."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm outline-none focus:border-[#35408e] dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#35408e] py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#262f6d] dark:bg-[#ffd41c] dark:text-[#232b66]"
                >
                  Publish Announcement
                </button>
              </form>
            </section>

            <section className="space-y-3 lg:col-span-7">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">Recent Notices</h2>
              {allAnnouncements.length === 0 ? (
                <div className={`${CARD} p-6 text-center text-xs text-slate-500 dark:text-slate-400`}>
                  No announcements published yet.
                </div>
              ) : (
                allAnnouncements.map((ann) => (
                  <article key={ann.id} className={`${CARD} p-5`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-full bg-[#ffd41c]/35 px-3 py-0.5 text-xs font-bold text-[#35408e] dark:text-[#ffd41c]">
                        {ann.tag}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">{ann.date}</span>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnouncement(ann.id)}
                          aria-label="Delete announcement"
                          className="rounded px-1.5 py-0.5 text-xs font-bold text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50"
                        >
                          ×
                        </button>
                      </div>
                    </div>
                    <h3 className="mt-2 text-sm font-bold text-slate-900 dark:text-white">{ann.title}</h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{ann.body}</p>
                    <p className="mt-2 text-[11px] text-slate-400">Posted by {ann.author}</p>
                  </article>
                ))
              )}
            </section>
          </div>
        )
      }

      case 'admin-profile':
        return (
          <div className="space-y-6">
            <div>
              <h1 className="text-xl font-bold text-slate-900 dark:text-white">Administrator Profile</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Account details and portal sync status. Click a covered box to reveal or hide it.
              </p>
            </div>
            <div className={`${CARD} grid grid-cols-1 gap-4 p-6 sm:grid-cols-2`}>
              <div>
                <p className="text-xs text-slate-400">Administrator Name</p>
                <SpoilerText
                  value={currentUser.name}
                  className="text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <p className="text-xs text-slate-400">Email</p>
                <SpoilerText
                  value={currentUser.email}
                  className="text-sm font-semibold text-slate-800 dark:text-slate-100"
                />
              </div>
              <div>
                <p className="text-xs text-slate-400">Role</p>
                <p className="mt-1 text-sm font-bold text-[#35408e] uppercase dark:text-[#ffd41c]">{currentUser.role}</p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Backend Mode</p>
                <p className="mt-1 text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {syncStatus.mode === 'firestore' ? 'Firebase Firestore Live' : 'Local Demo Mode'}
                </p>
              </div>
            </div>

          </div>
        )

      case 'overview':
      default:
        return (
          <div className="space-y-6">
            <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#4f5ec4] via-[#35408e] to-[#171d4b] px-6 py-6 text-white shadow-lg shadow-[#1b225c]/25 ring-1 ring-white/10 sm:px-8">
              <div className="pointer-events-none absolute -top-12 right-24 h-40 w-40 rounded-full bg-[#ffd41c]/15 blur-2xl" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="inline-block rounded-full bg-[#ffd41c] px-3 py-0.5 text-[11px] font-bold text-[#232b66] uppercase">
                    Trackable Dash • Admin Portal
                  </span>
                  <h1 className="mt-3 text-2xl font-bold sm:text-3xl">
                    Welcome back, {currentUser.name}!
                  </h1>
                  <p className="mt-1 text-xs text-white/85 sm:text-sm">
                    Manage NU MOA CT sections 12SHS2510 &amp; 12SHS2509, student records, and credentials.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('accounts')}
                    className="rounded-full bg-[#ffd41c] px-5 py-2 text-xs font-bold text-[#232b66] shadow-sm hover:brightness-95"
                  >
                    View Credentials
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('students')}
                    className="rounded-full bg-white/15 px-5 py-2 text-xs font-semibold text-white ring-1 ring-white/25 hover:bg-white/20"
                  >
                    Manage Students
                  </button>
                </div>
              </div>
            </section>

            <div data-tour="admin-kpis" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className={`${CARD} p-5`}>
                <p className="text-xs text-slate-500 dark:text-slate-400">Registered Students</p>
                <p className="mt-1 text-2xl font-bold text-[#35408e] dark:text-[#ffd41c]">{students.length}</p>
              </div>
              <div className="rounded-2xl border-2 border-[#35408e] bg-white p-5 shadow-sm dark:border-[#ffd41c] dark:bg-[#181e38]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Overall Grade Average</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{overallAvg}</p>
              </div>
              <div className="rounded-2xl border border-[#ffd41c] bg-[#fff9dc] p-5 shadow-sm dark:border-[#ffd41c]/60 dark:bg-[#272318]">
                <p className="text-xs text-[#35408e] dark:text-[#ffd41c]">Average Attendance</p>
                <p className="mt-1 text-2xl font-bold text-[#35408e] dark:text-[#ffd41c]">{avgAttendance}%</p>
              </div>
              <div className={`${CARD} p-5`}>
                <p className="text-xs text-slate-500 dark:text-slate-400">Total Accounts</p>
                <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">{accounts.length}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <section className={`${CARD} p-5 lg:col-span-8`}>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Subject Overview {selectedStudent?.student?.name ? `(${selectedStudent.student.name})` : ''}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('students')}
                    className="text-xs font-semibold text-[#35408e] hover:text-[#242c66] dark:text-[#ffd41c]"
                  >
                    Manage students
                  </button>
                </div>
                {selectedStudent ? (
                  <SubjectBarChart subjects={selectedStudent.subjects || []} />
                ) : (
                  <p className="flex h-64 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
                    No students registered yet.
                  </p>
                )}
              </section>

              <section data-tour="admin-sections" className={`${CARD} space-y-3 p-5 lg:col-span-4`}>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">Sections Directory</h2>
                {sectionCounts.map((sec) => (
                  <button
                    key={sec.section}
                    type="button"
                    onClick={() => {
                      setSectionFilter(sec.section)
                      setActiveTab('students')
                    }}
                    className="flex w-full items-center justify-between rounded-xl bg-[#f5f6fb] p-4 text-left transition hover:bg-[#eef0fb] dark:bg-[#11162b] dark:hover:bg-[#1d2444]"
                  >
                    <span className="text-xs font-bold text-[#35408e] dark:text-[#ffd41c]">{sec.section}</span>
                    <span className="rounded-full bg-[#ffd41c] px-2.5 py-0.5 text-[11px] font-bold text-[#232b66]">
                      {sec.count} student{sec.count === 1 ? '' : 's'}
                    </span>
                  </button>
                ))}
              </section>
            </div>
          </div>
        )
    }
  }

  const adminSearchResults = []
  if (query) {
    for (const item of ADMIN_NAV_ITEMS) {
      if (item.label.toLowerCase().includes(query)) {
        adminSearchResults.push({
          id: `nav-${item.id}`,
          type: 'Page',
          title: item.label,
          subtitle: 'Open admin section',
          onSelect: () => setActiveTab(item.id),
        })
      }
    }

    for (const entry of students) {
      const sName = entry.student?.name || ''
      const sEmail = entry.student?.email || ''
      const sSec = entry.student?.section || ''
      if (
        sName.toLowerCase().includes(query) ||
        sEmail.toLowerCase().includes(query) ||
        sSec.toLowerCase().includes(query)
      ) {
        adminSearchResults.push({
          id: `stu-${entry.id}`,
          type: 'Student',
          title: sName,
          subtitle: `${sSec} • ${sEmail}`,
          onSelect: () => {
            setSelectedId(entry.id)
            setActiveTab('students')
          },
        })
      }

      for (const t of entry.tasks || []) {
        if (t.title?.toLowerCase().includes(query) || t.subject?.toLowerCase().includes(query)) {
          adminSearchResults.push({
            id: `stask-${entry.id}-${t.id}`,
            type: 'Task',
            title: t.title,
            subtitle: `${sName} • ${t.subject}`,
            onSelect: () => {
              setSelectedId(entry.id)
              setActiveTab('students')
            },
          })
        }
      }
    }

    for (const ann of schoolConfig.announcements || []) {
      if (
        ann.title?.toLowerCase().includes(query) ||
        ann.body?.toLowerCase().includes(query) ||
        ann.tag?.toLowerCase().includes(query)
      ) {
        adminSearchResults.push({
          id: `ann-${ann.id}`,
          type: 'Announcement',
          title: ann.title,
          subtitle: `${ann.tag} • ${ann.date}`,
          onSelect: () => setActiveTab('announcements'),
        })
      }
    }

    for (const note of schoolConfig.notes || []) {
      if (note.text?.toLowerCase().includes(query) || note.tag?.toLowerCase().includes(query)) {
        adminSearchResults.push({
          id: `note-${note.id}`,
          type: 'Note',
          title: note.text,
          subtitle: note.tag || 'All Sections',
          onSelect: () => setActiveTab('students'),
        })
      }
    }

    for (const sec of ALLOWED_SECTIONS) {
      for (const slot of schoolConfig.schedules?.[sec] || []) {
        if (
          slot.subject?.toLowerCase().includes(query) ||
          slot.day?.toLowerCase().includes(query)
        ) {
          adminSearchResults.push({
            id: `sch-${sec}-${slot.id}`,
            type: 'Schedule',
            title: slot.subject,
            subtitle: `${sec} • ${slot.day} • ${slot.time}`,
            onSelect: () => {
              setSchedSection(sec)
              setActiveTab('schedule')
            },
          })
        }
      }
    }
  }

  const visibleAdminResults = adminSearchResults.slice(0, 8)

  const handleSelectAdminResult = (item) => {
    setSearchFocused(false)
    setSearch('')
    if (item.type === 'Student') {
      setSectionFilter('ALL')
      setStudentSearch('')
    }
    item.onSelect()
  }

  return (
    <div className="min-h-screen bg-[#f5f6fb] p-3 transition-colors sm:p-5 lg:h-screen lg:overflow-hidden dark:bg-[#0f1326]">
      <div className="mx-auto flex h-full max-w-[1380px] gap-6">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onLogout={onLogout}
          mobileOpen={mobileMenuOpen}
          onOpenMobile={() => setMobileMenuOpen(true)}
          onCloseMobile={() => setMobileMenuOpen(false)}
          navItems={ADMIN_NAV_ITEMS}
          badgeText="Admin Portal"
        />

        <main className="flex min-w-0 flex-1 flex-col gap-5 overflow-x-clip lg:overflow-y-auto lg:pr-1">
          <header className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-slate-700 shadow-sm ring-1 ring-slate-200/80 lg:hidden dark:bg-[#181e38] dark:text-slate-200 dark:ring-slate-700"
              aria-label="Open navigation menu"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <div className="order-last flex w-full justify-center sm:order-none sm:flex-1">
              <div data-tour="global-search" className="relative w-full max-w-md">
                <svg
                  className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-slate-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <path d="m21 21-4.3-4.3" />
                </svg>
                <input
                  type="search"
                  value={search}
                  onFocus={() => setSearchFocused(true)}
                  onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setSearchFocused(true)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && visibleAdminResults.length > 0) {
                      e.preventDefault()
                      handleSelectAdminResult(visibleAdminResults[0])
                    }
                  }}
                  placeholder="Search students, tasks, announcements, schedule..."
                  className="w-full rounded-full bg-white py-2.5 pr-4 pl-10 text-base text-slate-700 placeholder-slate-400 shadow-[0_6px_20px_rgba(53,64,142,0.08)] ring-1 ring-slate-100 transition outline-none focus:ring-2 focus:ring-[#35408e] sm:text-sm dark:bg-[#181e38] dark:text-slate-100 dark:placeholder-slate-400 dark:ring-slate-700 dark:focus:ring-[#ffd41c]"
                />

                {searchFocused && query && (
                  <div className="absolute top-full right-0 left-0 z-40 mt-2 max-h-80 overflow-y-auto rounded-2xl bg-white p-2 shadow-xl ring-1 ring-slate-200/80 dark:bg-[#181e38] dark:ring-slate-700">
                    {visibleAdminResults.length === 0 ? (
                      <p className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                        No matches for &ldquo;{search}&rdquo;.
                      </p>
                    ) : (
                      <div className="space-y-1">
                        {visibleAdminResults.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onMouseDown={() => handleSelectAdminResult(item)}
                            className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-[#eef0fb] dark:hover:bg-[#232b52]"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                                {item.title}
                              </p>
                              <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                {item.subtitle}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#ffd41c]/35 px-2 py-0.5 text-[10px] font-bold text-[#35408e] dark:text-[#ffd41c]">
                              {item.type}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                data-tour="help-trigger"
                onClick={() => {
                  setActiveTab('overview')
                  onOpenTutorial()
                }}
                aria-label="Open quickstart tutorial"
                title="Quickstart Guide"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[#35408e] shadow-sm ring-1 ring-slate-100 transition hover:-translate-y-0.5 hover:bg-[#eef0fb] dark:bg-[#1e2647] dark:text-[#ffd41c] dark:ring-slate-700 dark:hover:bg-[#27315a]"
              >
                ?
              </button>

              <ThemeToggle darkMode={darkMode} onToggle={onToggleDarkMode} />

              <button
                type="button"
                onClick={() => setActiveTab('admin-profile')}
                aria-label="Open administrator profile"
                className="flex items-center gap-2.5 rounded-full p-1 text-left transition hover:bg-white/70 sm:pr-2 dark:hover:bg-white/10"
              >
                <img
                  src="/models/nu-logo.png"
                  alt={currentUser.name}
                  className="h-9 w-9 rounded-full bg-[#242c66] object-contain p-1 shadow-sm ring-2 ring-[#ffd41c] sm:h-10 sm:w-10"
                />
                <div className="hidden leading-tight sm:block">
                  <p className="text-xs font-bold text-slate-900 sm:text-sm dark:text-slate-100">{currentUser.name}</p>
                  <p className="text-[10px] font-semibold tracking-wide text-[#35408e] uppercase dark:text-[#ffd41c]">
                    Administrator
                  </p>
                </div>
              </button>
            </div>
          </header>

          {syncStatus.error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              Firestore sync error: {syncStatus.error}. Make sure you have deployed the updated{' '}
              <code>firestore.rules</code> in Firebase Console so administrators can read all student records.
            </div>
          )}

          {saveMessage && (
            <div className="flex items-center justify-between rounded-2xl border border-[#35408e]/20 bg-[#eef0fb] px-4 py-2.5 text-xs font-semibold text-[#35408e] dark:border-slate-700 dark:bg-[#1e2647] dark:text-[#ffd41c]">
              <span>{saveMessage}</span>
              <button
                type="button"
                onClick={() => setSaveMessage('')}
                className="text-slate-500 hover:text-slate-800 dark:text-slate-300"
              >
                Dismiss
              </button>
            </div>
          )}

          <div
            key={activeTab}
            className={`pb-24 lg:pb-4 ${
              tabDirection === 'back' ? 'animate-tab-back' : 'animate-tab-forward'
            }`}
          >
            {renderTabContent()}
          </div>
        </main>
      </div>
    </div>
  )
}
