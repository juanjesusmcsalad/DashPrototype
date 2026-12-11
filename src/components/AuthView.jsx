import { useState } from 'react'
import { isFirebaseConfigured } from '../firebase'
import {
  sendPasswordResetForEmail,
  signInWithRole,
  signUpStudent,
} from '../services/authService'
import ThemeToggle from './ThemeToggle'

const AUTH_MODES = ['signin', 'signup', 'admin']

export default function AuthView({ darkMode, onToggleDarkMode }) {
  const [mode, setMode] = useState('signin') // 'signin' | 'signup' | 'admin'
  const [modeDirection, setModeDirection] = useState('forward')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [staySignedIn, setStaySignedIn] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(false)
  const [resetting, setResetting] = useState(false)

  const switchMode = (nextMode) => {
    if (nextMode !== mode) {
      setModeDirection(
        AUTH_MODES.indexOf(nextMode) < AUTH_MODES.indexOf(mode) ? 'back' : 'forward'
      )
    }
    setMode(nextMode)
    setError('')
    setNotice('')
    setPassword('')
  }

  const handleForgotPassword = async () => {
    setError('')
    setNotice('')
    const clean = email.trim()
    if (!clean) {
      setError('Enter your email address above first, then click Forgot password.')
      return
    }
    setResetting(true)
    try {
      await sendPasswordResetForEmail(clean)
      setNotice(`Password reset email sent to ${clean}. Check your inbox or spam folder.`)
    } catch (err) {
      setError(err.message || 'Could not send password reset email.')
    } finally {
      setResetting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setNotice('')
    setLoading(true)

    try {
      if (mode === 'signup') {
        await signUpStudent({ name, email, password, staySignedIn })
      } else if (mode === 'admin') {
        await signInWithRole({ email, password, expectedRole: 'admin', staySignedIn })
      } else {
        await signInWithRole({ email, password, expectedRole: 'student', staySignedIn })
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f5f6fb] p-3 transition-colors sm:p-6 dark:bg-[#0f1326]">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl bg-white shadow-xl shadow-[#35408e]/10 ring-1 ring-slate-100 lg:grid-cols-12 dark:bg-[#181e38] dark:ring-slate-700/70">
        {/* Left Brand Showcase */}
        <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#4f5ec4] via-[#35408e] to-[#171d4b] p-5 text-white sm:p-8 lg:col-span-5">
          <div className="pointer-events-none absolute -top-16 -right-16 h-52 w-52 rounded-full bg-[#ffd41c]/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-12 h-48 w-48 rounded-full bg-[#1a214f]/50 blur-2xl" />

          <div className="relative z-10">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#242c66]/80 p-1.5 ring-1 ring-[#ffd41c]/50 sm:h-12 sm:w-12">
                <img
                  src="/models/nu-logo.png"
                  alt="National University Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <p className="text-[11px] font-bold tracking-wider text-[#ffd41c] uppercase sm:text-xs">
                  NU MOA • CT Senior High
                </p>
                <p className="text-sm font-semibold text-white">Trackable Dash</p>
              </div>
            </div>

            <h1 className="mt-5 text-xl font-bold leading-snug sm:mt-8 sm:text-3xl">
              {mode === 'admin'
                ? 'Administrator Control Center'
                : 'Track your Senior High journey in one place.'}
            </h1>
            <p className="mt-2 text-xs leading-relaxed text-white/80 sm:mt-2.5 sm:text-sm">
              {mode === 'admin'
                ? 'Manage students, inspect user credentials, edit grades, and publish announcements.'
                : 'Track your grades, attendance, tasks, and academic insights in one place.'}
            </p>
          </div>

          {/* Mascot Showcase */}
          <div className="relative z-10 mt-4 flex items-center justify-center pt-2 sm:mt-8 sm:pt-4" aria-hidden="true">
            <img
              src="/models/bulldawg.png"
              alt=""
              className="h-28 w-28 object-contain drop-shadow-xl sm:h-48 sm:w-48"
            />
          </div>
        </div>

        {/* Right Auth Form */}
        <div className="flex flex-col justify-center p-5 sm:p-10 lg:col-span-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full bg-[#f5f6fb] p-1 ring-1 ring-slate-200/80 dark:bg-[#11162b] dark:ring-slate-700">
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 ease-out ${
                  mode === 'signin'
                    ? 'bg-gradient-to-r from-[#424fa6] to-[#20275e] text-white shadow-sm'
                    : 'text-slate-600 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#eef0fb] hover:to-[#e2e7fb] hover:text-[#35408e] dark:text-slate-300 dark:hover:from-[#1f274d] dark:hover:to-[#171d3c] dark:hover:text-[#ffd41c]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 ease-out ${
                  mode === 'signup'
                    ? 'bg-gradient-to-r from-[#424fa6] to-[#20275e] text-white shadow-sm'
                    : 'text-slate-600 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#eef0fb] hover:to-[#e2e7fb] hover:text-[#35408e] dark:text-slate-300 dark:hover:from-[#1f274d] dark:hover:to-[#171d3c] dark:hover:text-[#ffd41c]'
                }`}
              >
                Sign Up
              </button>
              <button
                type="button"
                onClick={() => switchMode('admin')}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 ease-out ${
                  mode === 'admin'
                    ? 'bg-gradient-to-r from-[#ffd41c] to-[#f2b800] text-[#232b66] shadow-sm'
                    : 'text-slate-600 hover:-translate-y-0.5 hover:bg-gradient-to-r hover:from-[#eef0fb] hover:to-[#e2e7fb] hover:text-[#35408e] dark:text-slate-300 dark:hover:from-[#1f274d] dark:hover:to-[#171d3c] dark:hover:text-[#ffd41c]'
                }`}
              >
                Admin Login
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!isFirebaseConfigured && (
                <span className="rounded-full bg-[#ffd41c]/25 px-2.5 py-1 text-[11px] font-semibold text-[#35408e] ring-1 ring-[#ffd41c] dark:bg-[#ffd41c]/15 dark:text-[#ffd41c]">
                  Local Preview Mode
                </span>
              )}
              <ThemeToggle darkMode={darkMode} onToggle={onToggleDarkMode} />
            </div>
          </div>

          <div
            key={mode}
            className={modeDirection === 'back' ? 'animate-tab-back' : 'animate-tab-forward'}
          >
          <div className="mb-5">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">
              {mode === 'signup'
                ? 'Create Student Account'
                : mode === 'admin'
                  ? 'Administrator Sign In'
                  : 'Welcome Back, Student'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {mode === 'signup'
                ? 'Enter your name, email, and password to create your dashboard account.'
                : mode === 'admin'
                  ? 'Authorized faculty and administrators only.'
                  : 'Sign in with your email and password.'}
            </p>
          </div>

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              {notice}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Juan Dela Cruz"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#35408e] focus:ring-2 focus:ring-[#35408e]/15 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  mode === 'admin'
                    ? 'admin@nu-moa.edu.ph'
                    : 'student@nu-moa.edu.ph'
                }
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-[#35408e] focus:ring-2 focus:ring-[#35408e]/15 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Password
                </label>
                {mode !== 'signup' && isFirebaseConfigured && (
                  <button
                    type="button"
                    disabled={resetting}
                    onClick={handleForgotPassword}
                    className="text-[11px] font-semibold text-[#35408e] hover:underline disabled:opacity-50 dark:text-[#ffd41c]"
                  >
                    {resetting ? 'Sending...' : 'Forgot password?'}
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full rounded-xl border border-slate-200 py-2.5 pr-14 pl-3.5 text-sm outline-none focus:border-[#35408e] focus:ring-2 focus:ring-[#35408e]/15 dark:border-slate-700 dark:bg-[#11162b] dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-slate-100"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs dark:border-slate-700/80 dark:bg-[#11162b]/70">
              <span className="flex items-center gap-2.5 font-semibold text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={staySignedIn}
                  onChange={(e) => setStaySignedIn(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#35408e] accent-[#35408e] focus:ring-[#35408e]/25 dark:border-slate-600 dark:accent-[#ffd41c]"
                />
                Stay signed in
              </span>
              <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {staySignedIn ? 'Remember on this device' : 'This session only'}
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className={`w-full rounded-full py-2.5 text-sm font-bold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md disabled:opacity-60 ${
                mode === 'admin'
                  ? 'bg-gradient-to-r from-[#ffd41c] to-[#f2b800] text-[#232b66] hover:brightness-95'
                  : 'bg-gradient-to-r from-[#424fa6] via-[#35408e] to-[#20275e] text-white hover:from-[#35408e] hover:to-[#151b45]'
              }`}
            >
              {loading
                ? 'Please wait...'
                : mode === 'signup'
                  ? 'Create Student Account'
                  : mode === 'admin'
                    ? 'Sign In as Administrator'
                    : 'Sign In'}
            </button>
          </form>

          <p className="mt-5 border-t border-slate-100 pt-3.5 text-[11px] leading-relaxed text-slate-500 dark:border-slate-700/70 dark:text-slate-400">
            <strong className="font-semibold text-slate-700 dark:text-slate-200">
              NU MOA CT Senior High
            </strong>{' '}
            • Academic records are visible only to you and authorized class administrators. Need
            help? Contact your class adviser.
          </p>
          </div>
        </div>
      </div>
    </div>
  )
}
