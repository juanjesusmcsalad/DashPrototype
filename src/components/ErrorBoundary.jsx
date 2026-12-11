import { Component } from 'react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    }
  }

  componentDidCatch(error) {
    console.error('Portal ErrorBoundary caught error:', error)
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f6fb] p-4 text-slate-800 dark:bg-[#0f1326] dark:text-slate-100">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 text-center shadow-xl ring-1 ring-slate-200/80 dark:bg-[#181e38] dark:ring-slate-700">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#35408e] text-lg font-bold text-[#ffd41c]">
            !
          </div>
          <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">
            Page Load Interrupted
          </h1>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            A network or browser refresh interrupted rendering. Reload to restore your dashboard cleanly.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 w-full rounded-full bg-[#ffd41c] px-5 py-2.5 text-xs font-bold text-[#232b66] shadow-sm transition hover:brightness-95"
          >
            Reload Portal
          </button>
        </div>
      </div>
    )
  }
}
