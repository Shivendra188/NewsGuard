import { useState } from 'react'

import HistoryPage from './components/History'
import ModelAnalytics from './components/ModelAnalytics'

import {
  ShieldCheck,
  LayoutDashboard,
  Search,
  History as HistoryIcon,
  ChartNoAxesCombined,
  Settings,
  Menu,
  X,
  Link as LinkIcon,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Newspaper,
  Activity,
  FileSearch,
  Shield,
} from 'lucide-react'

const API_URL = 'http://127.0.0.1:8000'

function App() {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [activePage, setActivePage] = useState('Dashboard')

  // Navigation
  const navigation = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Fact Checker', icon: Search },
    { label: 'History', icon: HistoryIcon },
    { label: 'Model Analytics', icon: ChartNoAxesCombined },
  ]

  // Monochrome styles
  const cardClass =
    'border border-[#303030] bg-[#151515] rounded-2xl'

  const secondaryText = 'text-[#A1A1AA]'
  const primaryText = 'text-[#F5F5F5]'

  // Verdict styles: neutral monochrome
  const assessmentStyle = (verdict) => {
    switch (verdict?.toLowerCase()) {
      case 'supported':
        return 'border-white/30 bg-white/10 text-white'

      case 'contradicted':
        return 'border-[#777] bg-[#303030] text-white'

      case 'conflicting_evidence':
        return 'border-[#777] bg-[#252525] text-[#D4D4D8]'

      default:
        return 'border-[#444] bg-[#202020] text-[#A1A1AA]'
    }
  }

  // Analyze article URL
  const analyzeArticle = async (e) => {
    e.preventDefault()

    if (!url.trim()) {
      setError('Please enter a news article URL.')
      return
    }

    try {
      new URL(url)
    } catch {
      setError('Please enter a valid article URL.')
      return
    }

    setLoading(true)
    setError('')
    setResult(null)

    try {
      const response = await fetch(
        `${API_URL}/api/news/fact-check-url`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ url: url.trim() }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        const message =
          typeof data.detail === 'string'
            ? data.detail
            : 'Article analysis failed.'

        throw new Error(message)
      }

      setResult(data)
      setActivePage('Fact Checker')
    } catch (err) {
      setError(
        err.message || 'Unable to connect to NewsGuard backend.'
      )
    } finally {
      setLoading(false)
    }
  }

  // Dashboard statistics
  const stats = [
    {
      label: 'Claims analyzed',
      value: result?.fact_check?.total_claims ?? '—',
      icon: Search,
    },
    {
      label: 'Evidence found',
      value: result?.evidence_retrieved?.total_evidence ?? '—',
      icon: LinkIcon,
    },
    {
      label: 'Article words',
      value: result?.article?.word_count ?? '—',
      icon: FileSearch,
    },
  ]

  const navigate = (page) => {
    setActivePage(page)
    setSidebarOpen(false)
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#F5F5F5]">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 z-50 flex h-screen w-64 flex-col border-r border-[#303030] bg-[#0D0D0D] p-6 transition-transform duration-300 ${
          sidebarOpen
            ? 'translate-x-0'
            : '-translate-x-full lg:translate-x-0'
        }`}
      >

        {/* Logo */}
        <div className="mb-12 flex items-center justify-between">

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-[#444] bg-[#202020] p-2">
              <ShieldCheck size={26} />
            </div>

            <div>
              <h1 className="text-xl font-bold tracking-tight">
                NewsGuard
              </h1>

              <p className="text-xs text-[#888]">
                AI Fact Verification
              </p>
            </div>
          </div>

          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden"
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>

        </div>

        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-[#777]">
          Workspace
        </p>

        {/* Navigation */}
        <nav className="space-y-2">

          {navigation.map(({ label, icon: Icon }) => {
            const active = activePage === label

            return (
              <button
                key={label}
                onClick={() => navigate(label)}
                className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
                  active
                    ? 'border border-[#444] bg-[#202020] text-white'
                    : 'text-[#999] hover:bg-[#1B1B1B] hover:text-white'
                }`}
              >
                <Icon size={19} />
                {label}
              </button>
            )
          })}

        </nav>

        {/* Sidebar bottom */}
        <div className="mt-auto">

          <button
            onClick={() => navigate('Settings')}
            className={`flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm transition ${
              activePage === 'Settings'
                ? 'bg-[#202020] text-white'
                : 'text-[#999] hover:bg-[#1B1B1B] hover:text-white'
            }`}
          >
            <Settings size={19} />
            Settings
          </button>

          <div className="mt-5 rounded-xl border border-[#303030] bg-[#151515] p-4">

            <div className="flex items-center gap-2">
              <ShieldCheck size={17} />
              <span className="text-sm font-semibold">
                NewsGuard AI
              </span>
            </div>

            <p className="mt-2 text-xs leading-5 text-[#888]">
              Analyzing claims using machine learning and external evidence.
            </p>

          </div>
        </div>

      </aside>

      {/* Main content */}
      <main className="min-h-screen lg:ml-64">

        {/* Header */}
        <header className="flex h-20 items-center justify-between border-b border-[#303030] px-6 md:px-10">

          <div className="flex items-center gap-3">

            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu size={22} />
            </button>

            <div>
              <p className="text-sm text-[#777]">
                Workspace / Overview
              </p>

              <h2 className="font-semibold">
                {activePage}
              </h2>
            </div>

          </div>

          <div className="flex items-center gap-2 rounded-full border border-[#303030] bg-[#151515] px-3 py-2">

            <span className="h-2 w-2 rounded-full bg-white" />

            <span className="text-xs text-[#CCC]">
              AI Engine
            </span>

          </div>

        </header>

        {/* Page content */}
        <div className="mx-auto max-w-7xl space-y-8 p-6 md:p-10">

          {/* Settings */}
          {activePage === 'Settings' && (
            <section className={`${cardClass} p-6`}>

              <h2 className="text-xl font-bold">
                Settings
              </h2>

              <p className={`mt-2 text-sm ${secondaryText}`}>
                NewsGuard appearance and application information.
              </p>

              <div className="mt-6 flex items-center justify-between border-t border-[#303030] pt-5">

                <div>
                  <h3 className="font-semibold">
                    Appearance
                  </h3>

                  <p className="mt-1 text-sm text-[#888]">
                    Fixed black and white interface.
                  </p>
                </div>

                <span className="rounded-lg border border-[#444] bg-[#202020] px-4 py-2 text-sm">
                  Dark mode
                </span>

              </div>

            </section>
          )}

          {/* History */}
          {activePage === 'History' && (
            <HistoryPage theme="dark" />
          )}

          {/* Model analytics */}
          {activePage === 'Model Analytics' && (
            <ModelAnalytics />
          )}

          {/* Dashboard and Fact Checker */}
          {(activePage === 'Dashboard' ||
            activePage === 'Fact Checker') && (
            <>

              {/* Hero */}
              <section>

                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#888]">
                  Intelligent Fact Verification
                </p>

                <h1 className="text-3xl font-bold tracking-tight md:text-4xl">
                  Verify news with confidence.
                </h1>

                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#999]">
                  Analyze news articles, extract factual claims,
                  retrieve external evidence, and examine whether
                  the evidence supports each claim.
                </p>

              </section>

              {/* URL analyzer */}
              <section className={`${cardClass} p-6 md:p-8`}>

                <div className="mb-6 flex items-center gap-3">

                  <div className="rounded-xl border border-[#383838] bg-[#202020] p-3">
                    <Search size={22} />
                  </div>

                  <div>
                    <h3 className="font-semibold">
                      Analyze a news article
                    </h3>

                    <p className="text-xs text-[#888]">
                      Paste the URL of a specific news article.
                    </p>
                  </div>

                </div>

                <form onSubmit={analyzeArticle}>

                  <div className="flex flex-col gap-3 rounded-xl border border-[#383838] bg-[#0D0D0D] p-2 md:flex-row">

                    <div className="flex flex-1 items-center gap-3 px-3">

                      <LinkIcon
                        size={19}
                        className="shrink-0 text-[#777]"
                      />

                      <input
                        type="url"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://example.com/news/article"
                        className="w-full bg-transparent py-3 text-sm text-white outline-none placeholder:text-[#555]"
                        required
                      />

                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3 text-sm font-bold text-black transition hover:bg-[#D4D4D4] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {loading ? 'Analyzing...' : 'Analyze Article'}

                      {!loading && <ArrowRight size={17} />}
                    </button>

                  </div>

                </form>

                {/* Error */}
                {error && (
                  <div className="mt-4 rounded-xl border border-[#444] bg-[#202020] p-4 text-sm text-[#DDD]">
                    <div className="flex items-start gap-2">
                      <ShieldAlert size={18} className="mt-0.5 shrink-0" />
                      <p>{error}</p>
                    </div>
                  </div>
                )}

                {/* Loading */}
                {loading && (
                  <div className="mt-5 flex items-center gap-3 text-sm text-[#AAA]">

                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />

                    Extracting article, searching evidence and checking claims...

                  </div>
                )}

                <p className="mt-4 text-xs text-[#666]">
                  Note: Some publishers block automated article extraction.
                  If that happens, use a publisher that permits access or
                  provide the article text through a supported text-input feature.
                </p>

              </section>

              {/* Statistics */}
              <section className="grid gap-4 md:grid-cols-3">

                {stats.map(({ label, value, icon: Icon }) => (
                  <div
                    key={label}
                    className={`${cardClass} p-5 transition hover:border-[#555]`}
                  >

                    <div className="mb-4 flex items-center justify-between">

                      <span className="text-sm text-[#999]">
                        {label}
                      </span>

                      <Icon size={19} className="text-[#AAA]" />

                    </div>

                    <p className="text-3xl font-bold">
                      {value}
                    </p>

                  </div>
                ))}

              </section>

              {/* Results */}
              {result && (
                <section className="space-y-6">

                  {/* Article summary */}
                  <div className={`${cardClass} p-6`}>

                    <div className="mb-5 flex items-center gap-2">

                      <CheckCircle2 size={21} />

                      <h3 className="font-semibold">
                        Article analysis completed
                      </h3>

                    </div>

                    <div className="flex items-start gap-3">

                      <Newspaper
                        size={25}
                        className="mt-1 shrink-0 text-[#AAA]"
                      />

                      <div className="min-w-0">

                        <h2 className="text-xl font-bold">
                          {result.article?.title || 'Untitled article'}
                        </h2>

                        {result.article?.url && (
                          <a
                            href={result.article.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-flex max-w-full items-center gap-1 break-all text-xs text-[#AAA] hover:text-white hover:underline"
                          >
                            {result.article.url}
                            <ExternalLink size={13} />
                          </a>
                        )}

                      </div>

                    </div>

                    {/* ML prediction */}
                    <div className="mt-6 border-t border-[#303030] pt-5">

                      <p className="text-sm text-[#999]">
                        ML classification
                      </p>

                      <p className="mt-2 text-lg font-bold">
                        {result.ml_prediction?.prediction || 'Unavailable'}
                      </p>

                      {result.ml_prediction?.decision_score != null && (
                        <p className="mt-2 text-xs text-[#888]">
                          SVM decision score: {result.ml_prediction.decision_score}
                        </p>
                      )}

                      <p className="mt-3 text-xs leading-6 text-[#777]">
                        This ML prediction is a separate text-classification
                        signal, not proof of factual accuracy.
                      </p>

                    </div>

                  </div>

                  {/* Claim verification */}
                  <div className="space-y-4">

                    <div>
                      <h3 className="text-xl font-bold">
                        Claim verification
                      </h3>

                      <p className="mt-1 text-sm text-[#888]">
                        Evidence and assessment for individual claims.
                      </p>
                    </div>

                    {result.fact_check?.results?.map((item, index) => (

                      <div
                        key={index}
                        className={`${cardClass} p-6`}
                      >

                        {/* Claim heading */}
                        <div className="flex flex-wrap items-center justify-between gap-3">

                          <div className="flex items-center gap-2">

                            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#444] bg-[#202020] text-sm font-semibold">
                              {index + 1}
                            </span>

                            <h4 className="font-semibold">
                              Claim {index + 1}
                            </h4>

                          </div>

                          <span
                            className={`rounded-full border px-3 py-1 text-xs font-semibold ${assessmentStyle(
                              item.overall_assessment
                            )}`}
                          >
                            {(item.overall_assessment || 'uncertain')
                              .replaceAll('_', ' ')
                              .toUpperCase()}
                          </span>

                        </div>

                        {/* Claim text */}
                        <p className="mt-5 text-sm leading-7 text-[#DDD]">
                          {item.claim}
                        </p>

                        <p className="mt-3 text-xs text-[#777]">
                          Sources checked: {item.sources_checked ?? 0}
                        </p>

                        {/* Evidence */}
                        <div className="mt-5 space-y-3">

                          {item.evidence?.map((source, sourceIndex) => (

                            <div
                              key={sourceIndex}
                              className="rounded-xl border border-[#303030] bg-[#0D0D0D] p-4"
                            >

                              <div className="flex items-start gap-3">

                                <ShieldAlert
                                  size={17}
                                  className="mt-1 shrink-0 text-[#AAA]"
                                />

                                <div className="min-w-0">

                                  <h5 className="text-sm font-semibold">
                                    {source.title ||
                                      source.source ||
                                      'Evidence source'}
                                  </h5>

                                  <p className="mt-2 text-xs leading-6 text-[#999]">
                                    {source.evidence_text ||
                                      'No evidence text available.'}
                                  </p>

                                </div>

                              </div>

                              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

                                <span className="text-xs text-[#777]">
                                  {source.evidence_origin || 'External source'}
                                </span>

                                <span
                                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${assessmentStyle(
                                    source.verdict
                                  )}`}
                                >
                                  {(source.verdict || 'uncertain').toUpperCase()}
                                </span>

                              </div>

                              {source.url && (
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="mt-3 inline-flex items-center gap-1 text-xs text-[#AAA] hover:text-white hover:underline"
                                >
                                  Visit source
                                  <ExternalLink size={13} />
                                </a>
                              )}

                            </div>

                          ))}

                          {(!item.evidence ||
                            item.evidence.length === 0) && (
                            <p className="rounded-lg border border-[#303030] bg-[#0D0D0D] p-4 text-xs text-[#888]">
                              No usable evidence was retrieved for this claim.
                            </p>
                          )}

                        </div>

                      </div>

                    ))}

                    {(!result.fact_check?.results ||
                      result.fact_check.results.length === 0) && (
                      <div className={`${cardClass} p-6 text-sm text-[#999]`}>
                        No claims were extracted from this article.
                      </div>
                    )}

                  </div>

                </section>
              )}

              {/* Empty state */}
              {!result && !loading && (
                <section className="rounded-2xl border border-dashed border-[#383838] bg-[#101010] p-10 text-center">

                  <Clock3
                    className="mx-auto mb-4 text-[#777]"
                    size={30}
                  />

                  <h3 className="font-semibold">
                    Ready to analyze
                  </h3>

                  <p className="mt-2 text-sm text-[#888]">
                    Your article analysis and claim-level results will appear here.
                  </p>

                </section>
              )}

            </>
          )}

          {/* Footer */}
          <footer className="border-t border-[#303030] pt-6 text-center text-xs text-[#666]">
            NewsGuard AI · Evidence-based fact verification prototype
          </footer>

        </div>

      </main>
    </div>
  )
}

export default App