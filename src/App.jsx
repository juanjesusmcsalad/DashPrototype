import { lazy, Suspense, useEffect, useState } from 'react'
import AuthView from './components/AuthView'
import DashboardView from './components/DashboardView'
import Header from './components/Header'
import QuickstartModal from './components/QuickstartModal'
import Sidebar from './components/Sidebar'

const AdminDashboardView = lazy(() => import('./components/AdminDashboardView'))
import {
  AcademicProgressView,
  AnnouncementsView,
  EngagementAnalyticsView,
  PerformanceInsightsView,
  ProfileView,
  ScheduleView,
  TasksView,
} from './components/SubViews'
import { DEFAULT_STUDENT_DATA } from './data/defaultStudentData'
import { signOutUser, subscribeToAuthState, updateUserMetadata } from './services/authService'
import {
  subscribeToStudentData,
  updateStudentFields,
} from './services/studentService'
import { buildAttendanceUpdate } from './utils/academicHelpers'

function hasLocalTourDone(uid) {
  if (!uid) return true
  try {
    return localStorage.getItem(`dashprototype_tour_done_${uid}`) === '1'
  } catch {
    return false
  }
}

function markLocalTourDone(uid) {
  if (!uid) return
  try {
    localStorage.setItem(`dashprototype_tour_done_${uid}`, '1')
  } catch {
    // Ignore storage write errors.
  }
}

const STUDENT_TAB_ORDER = [
  'dashboard',
  'academic-progress',
  'tasks',
  'performance-insights',
  'engagement-analytics',
  'announcements',
  'schedule',
  'profile',
]

export default function App() {
  const [currentUser, setCurrentUser] = useState(undefined) // undefined = checking auth
  const [data, setData] = useState(DEFAULT_STUDENT_DATA)
  const [loadedStudentUid, setLoadedStudentUid] = useState(null)
  const [activeTab, setActiveTabState] = useState('dashboard')
  const [tabDirection, setTabDirection] = useState('forward')
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [syncStatus, setSyncStatus] = useState({ mode: 'demo', error: null })
  const [manualTutorialOpen, setManualTutorialOpen] = useState(false)
  const [dismissedTutorialUid, setDismissedTutorialUid] = useState(null)
  const [darkMode, setDarkMode] = useState(() => {
    try {
      return localStorage.getItem('dashprototype_theme') === 'dark'
    } catch {
      return false
    }
  })

  const setActiveTab = (nextTab) => {
    if (nextTab === activeTab) return
    const prevIdx = STUDENT_TAB_ORDER.indexOf(activeTab)
    const nextIdx = STUDENT_TAB_ORDER.indexOf(nextTab)
    setTabDirection(nextIdx >= 0 && prevIdx >= 0 && nextIdx < prevIdx ? 'back' : 'forward')
    setActiveTabState(nextTab)
  }

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', darkMode)
    try {
      localStorage.setItem('dashprototype_theme', darkMode ? 'dark' : 'light')
    } catch {
      // Ignore storage write errors.
    }
  }, [darkMode])

  const toggleDarkMode = () => setDarkMode((prev) => !prev)

  useEffect(() => {
    const unsubscribe = subscribeToAuthState((user) => {
      setCurrentUser(user)
      setActiveTabState('dashboard')
      setSearchQuery('')
    })
    return () => unsubscribe()
  }, [])

  useEffect(() => {
    if (!currentUser || currentUser.role === 'admin') return undefined
    const uid = currentUser.uid
    const unsubscribe = subscribeToStudentData(
      uid,
      currentUser,
      (nextData) => {
        setData(nextData)
        setLoadedStudentUid(uid)
      },
      setSyncStatus
    )
    return () => unsubscribe()
  }, [currentUser])

  const handleToggleTask = async (taskId) => {
    if (!currentUser) return
    const updatedTasks = data.tasks.map((task) =>
      task.id === taskId ? { ...task, completed: !task.completed } : task
    )
    setData((prev) => ({ ...prev, tasks: updatedTasks }))
    try {
      await updateStudentFields(currentUser.uid, { tasks: updatedTasks })
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleAddTask = async (newTask) => {
    if (!currentUser) return
    const updatedTasks = [newTask, ...data.tasks]
    setData((prev) => ({ ...prev, tasks: updatedTasks }))
    try {
      await updateStudentFields(currentUser.uid, { tasks: updatedTasks })
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleDeleteTask = async (taskId) => {
    if (!currentUser) return
    const updatedTasks = data.tasks.filter((task) => task.id !== taskId)
    setData((prev) => ({ ...prev, tasks: updatedTasks }))
    try {
      await updateStudentFields(currentUser.uid, { tasks: updatedTasks })
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleSaveSubjects = async (updatedSubjects) => {
    if (!currentUser) return
    setData((prev) => ({ ...prev, subjects: updatedSubjects }))
    try {
      await updateStudentFields(currentUser.uid, { subjects: updatedSubjects })
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleLogStudyHours = async (dayIndex, hoursToAdd) => {
    if (!currentUser) return
    const baseEngagement = data.weeklyEngagement || DEFAULT_STUDENT_DATA.weeklyEngagement
    const currentHours = [...(baseEngagement.studyHours || [0, 0, 0, 0, 0, 0, 0])]
    const nextVal = Number((Number(currentHours[dayIndex] || 0) + Number(hoursToAdd || 0)).toFixed(1))
    currentHours[dayIndex] = Math.min(16, Math.max(0, nextVal))
    const updatedEngagement = {
      labels: baseEngagement.labels || DEFAULT_STUDENT_DATA.weeklyEngagement.labels,
      targetHours: baseEngagement.targetHours || DEFAULT_STUDENT_DATA.weeklyEngagement.targetHours,
      studyHours: currentHours,
    }
    setData((prev) => ({ ...prev, weeklyEngagement: updatedEngagement }))
    try {
      await updateStudentFields(currentUser.uid, { weeklyEngagement: updatedEngagement })
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleResetStudyDay = async (dayIndex) => {
    if (!currentUser) return
    const baseEngagement = data.weeklyEngagement || DEFAULT_STUDENT_DATA.weeklyEngagement
    const currentHours = [...(baseEngagement.studyHours || [0, 0, 0, 0, 0, 0, 0])]
    currentHours[dayIndex] = 0
    const updatedEngagement = {
      labels: baseEngagement.labels || DEFAULT_STUDENT_DATA.weeklyEngagement.labels,
      targetHours: baseEngagement.targetHours || DEFAULT_STUDENT_DATA.weeklyEngagement.targetHours,
      studyHours: currentHours,
    }
    setData((prev) => ({ ...prev, weeklyEngagement: updatedEngagement }))
    try {
      await updateStudentFields(currentUser.uid, { weeklyEngagement: updatedEngagement })
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleMarkAttendance = async (dateKey, status) => {
    if (!currentUser || !dateKey) return
    const patch = buildAttendanceUpdate(data, dateKey, status)

    setData((prev) => ({
      ...prev,
      ...patch,
    }))
    try {
      await updateStudentFields(currentUser.uid, patch)
    } catch (err) {
      setSyncStatus((prev) => ({ ...prev, error: err.message }))
    }
  }

  const handleLogout = async () => {
    setManualTutorialOpen(false)
    await signOutUser()
  }

  const handleCloseTutorial = () => {
    setManualTutorialOpen(false)
    if (!currentUser?.uid) return
    const uid = currentUser.uid
    setDismissedTutorialUid(uid)
    markLocalTourDone(uid)
    setCurrentUser((prev) => (prev ? { ...prev, tutorialCompleted: true } : prev))
    updateUserMetadata(uid, { tutorialCompleted: true }).catch(() => {})
  }

  const tutorialAlreadyDone =
    Boolean(currentUser?.tutorialCompleted) || hasLocalTourDone(currentUser?.uid)
  const isTutorialOpen =
    Boolean(currentUser) &&
    (manualTutorialOpen || (!tutorialAlreadyDone && dismissedTutorialUid !== currentUser.uid))

  if (currentUser === undefined) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f6fb] text-sm font-semibold text-[#35408e] dark:bg-[#0f1326] dark:text-[#ffd41c]">
        Loading portal...
      </div>
    )
  }

  if (!currentUser) {
    return <AuthView darkMode={darkMode} onToggleDarkMode={toggleDarkMode} />
  }

  if (currentUser.role === 'admin') {
    return (
      <>
        <Suspense
          fallback={
            <div className="flex min-h-screen items-center justify-center bg-[#f5f6fb] text-sm font-semibold text-[#35408e] dark:bg-[#0f1326] dark:text-[#ffd41c]">
              Loading administrator portal...
            </div>
          }
        >
          <AdminDashboardView
            currentUser={currentUser}
            onLogout={handleLogout}
            onOpenTutorial={() => setManualTutorialOpen(true)}
            darkMode={darkMode}
            onToggleDarkMode={toggleDarkMode}
          />
        </Suspense>
        <QuickstartModal
          key={isTutorialOpen ? 'admin-tour-open' : 'admin-tour-closed'}
          isOpen={isTutorialOpen}
          role="admin"
          userName={currentUser.name}
          onClose={handleCloseTutorial}
        />
      </>
    )
  }

  const isStudentLoading = loadedStudentUid !== currentUser.uid

  const renderStudentSkeleton = () => (
    <div className="flex flex-col gap-3.5 xl:h-full xl:min-h-0" aria-busy="true" aria-label="Loading dashboard">
      <div className="h-28 shrink-0 animate-pulse rounded-3xl bg-slate-200/80 dark:bg-[#1e2647]" />
      <div className="grid grid-cols-1 gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-12">
        <div className="flex flex-col gap-3.5 xl:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <div className="h-20 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-[#1e2647]" />
            <div className="h-20 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-[#1e2647]" />
            <div className="h-20 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-[#1e2647]" />
          </div>
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div className="h-28 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-[#1e2647]" />
            <div className="h-28 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-[#1e2647]" />
          </div>
          <div className="h-56 animate-pulse rounded-2xl bg-slate-200/80 xl:flex-1 dark:bg-[#1e2647]" />
        </div>
        <div className="flex flex-col gap-3.5 xl:col-span-4">
          <div className="h-52 animate-pulse rounded-2xl bg-slate-200/80 dark:bg-[#1e2647]" />
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200/80 xl:flex-1 dark:bg-[#1e2647]" />
        </div>
      </div>
    </div>
  )

  const renderContent = () => {
    if (isStudentLoading) {
      return renderStudentSkeleton()
    }
    switch (activeTab) {
      case 'academic-progress':
        return (
          <AcademicProgressView
            data={data}
            searchQuery={searchQuery}
            onSaveSubjects={handleSaveSubjects}
          />
        )
      case 'tasks':
        return (
          <TasksView
            data={data}
            searchQuery={searchQuery}
            onToggleTask={handleToggleTask}
            onAddTask={handleAddTask}
            onDeleteTask={handleDeleteTask}
          />
        )
      case 'performance-insights':
        return <PerformanceInsightsView data={data} />
      case 'engagement-analytics':
        return (
          <EngagementAnalyticsView
            data={data}
            onLogStudyHours={handleLogStudyHours}
            onResetStudyDay={handleResetStudyDay}
            onMarkAttendance={handleMarkAttendance}
          />
        )
      case 'announcements':
        return <AnnouncementsView data={data} searchQuery={searchQuery} />
      case 'schedule':
        return <ScheduleView data={data} />
      case 'profile':
        return <ProfileView data={data} />
      case 'dashboard':
      default:
        return (
          <DashboardView
            data={data}
            searchQuery={searchQuery}
            onNavigate={setActiveTab}
            onMarkAttendance={handleMarkAttendance}
          />
        )
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f6fb] p-3 transition-colors sm:p-4 lg:h-screen lg:overflow-hidden dark:bg-[#0f1326]">
      <div className="mx-auto flex h-full max-w-[1380px] gap-5">
        <Sidebar
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onLogout={handleLogout}
          mobileOpen={mobileMenuOpen}
          onOpenMobile={() => setMobileMenuOpen(true)}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        <main
          className={`flex min-w-0 flex-1 flex-col gap-3.5 overflow-x-clip sm:gap-4 ${
            activeTab === 'dashboard'
              ? 'lg:overflow-y-auto xl:overflow-hidden'
              : 'lg:overflow-y-auto lg:pr-1'
          }`}
        >
          <Header
            student={data.student}
            data={data}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            announcements={data.announcements}
            onNavigate={setActiveTab}
            onOpenTutorial={() => {
              setActiveTab('dashboard')
              setManualTutorialOpen(true)
            }}
            darkMode={darkMode}
            onToggleDarkMode={toggleDarkMode}
          />

          {syncStatus.error && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              Sync warning: {syncStatus.error}
            </div>
          )}

          <div
            key={activeTab}
            className={`pb-24 lg:pb-0 ${
              tabDirection === 'back' ? 'animate-tab-back' : 'animate-tab-forward'
            } ${activeTab === 'dashboard' ? 'xl:flex xl:min-h-0 xl:flex-1 xl:flex-col' : ''}`}
          >
            {renderContent()}
          </div>
        </main>
      </div>

      <QuickstartModal
        key={isTutorialOpen ? 'student-tour-open' : 'student-tour-closed'}
        isOpen={isTutorialOpen}
        role="student"
        userName={currentUser.name}
        onClose={handleCloseTutorial}
      />
    </div>
  )
}
