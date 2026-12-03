import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Target,
  Flame,
  Timer,
  Calendar,
  FileText,
  Wallet,
  BookOpen,
  BarChart3,
  ShieldCheck,
  Moon,
  Sun,
  Check,
} from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useUIStore } from '../../store/useUIStore';

const PREVIEW_TABS = [
  {
    id: 'workflow',
    label: 'Connected Workflow',
    caption: 'Goals split into milestones, tasks, calendar blocks, and focus sessions.',
  },
  {
    id: 'habits',
    label: '14-Day Streaks',
    caption: 'Timezone-safe daily completions with duplicate prevention and streak recovery.',
  },
  {
    id: 'focus',
    label: 'Focus & Finance',
    caption: 'Server-authoritative Pomodoro sessions and decimal-safe monthly budgets.',
  },
];

const CAPABILITIES = [
  {
    icon: Target,
    title: 'Goals & Milestones',
    desc: 'Break long-term ambitions into ordered milestones with automatic progress calculation.',
  },
  {
    icon: CheckCircle2,
    title: 'Multi-View Tasks',
    desc: 'Switch between List, Kanban drag-and-drop Board, and Calendar deadlines with subtasks & recurrence.',
  },
  {
    icon: Flame,
    title: 'Habit Consistency',
    desc: 'Daily, weekly, and custom schedules with unique date-key protection and streak tracking.',
  },
  {
    icon: Calendar,
    title: 'Time-Blocked Calendar',
    desc: 'Drag-and-drop scheduling across month, week, and day views with automated reminders.',
  },
  {
    icon: Timer,
    title: 'Server-Synced Pomodoro',
    desc: 'Single active session locking, pause/resume tracking, and automatic task time logging.',
  },
  {
    icon: FileText,
    title: 'Versioned Rich Notes',
    desc: 'Autosaving knowledge base with optimistic concurrency control and goal/task linking.',
  },
  {
    icon: Wallet,
    title: 'Personal Finance Ledger',
    desc: 'Minor-unit integer precision for income, expenses, and monthly category budget alerts.',
  },
  {
    icon: BookOpen,
    title: 'Private Journal',
    desc: 'Daily, weekly, and monthly reflections with mood tracking and strict user isolation.',
  },
  {
    icon: BarChart3,
    title: 'Aggregated Analytics',
    desc: 'Database-level productivity trends, category time distribution, and Redis-cached dashboards.',
  },
];

export default function HomePage() {
  const user = useAuthStore((s) => s.user);
  const { theme, toggleTheme } = useUIStore();
  const [activeTab, setActiveTab] = useState('workflow');

  return (
    <div className="min-h-screen bg-[#EFECE6] text-zinc-900 dark:bg-[#09090B] dark:text-zinc-100">
      {/* Sticky Minimal Header */}
      <header className="sticky top-0 z-30 border-b border-stone-300/90 bg-[#EFECE6]/85 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/85">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 font-mono text-xs font-semibold text-white dark:bg-white dark:text-zinc-950">
              LO
            </div>
            <span className="text-sm font-semibold tracking-tight">LifeOS</span>
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-medium text-zinc-600 dark:text-zinc-400 md:flex">
            <a href="#preview" className="hover:text-zinc-900 dark:hover:text-white">
              Workspace
            </a>
            <a href="#modules" className="hover:text-zinc-900 dark:hover:text-white">
              Modules
            </a>
            <a href="#architecture" className="hover:text-zinc-900 dark:hover:text-white">
              Architecture
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg p-2 text-zinc-600 dark:text-zinc-400 hover:bg-stone-200/70 hover:text-zinc-900 dark:text-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                Open Workspace <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-stone-200/60 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
                >
                  Get Started <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-stone-300/90 dark:border-zinc-800">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-3xl space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3 py-1 font-mono text-[11px] text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              PERSONAL PRODUCTIVITY OPERATING SYSTEM
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-zinc-950 dark:text-white sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
              One calm operating system for your goals, focus, and daily execution.
            </h1>

            <p className="max-w-2xl text-base leading-relaxed text-zinc-600 dark:text-zinc-600 dark:text-zinc-400">
              Stop scattering your life across disconnected checklists, timers, spreadsheets, and note apps. LifeOS links milestones, tasks, calendar blocks, habits, focus sessions, finances, and private journaling into one fast workspace.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
              >
                {user ? 'Go to Dashboard' : 'Start Free Workspace'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-stone-300/90 bg-white px-5 py-2.5 text-sm font-medium text-zinc-800 transition hover:bg-stone-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                Sign In to Account
              </Link>
            </div>
          </div>

          {/* Interactive Product Preview */}
          <div id="preview" className="mt-14 rounded-2xl border border-stone-300 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-[#131316] sm:p-6">
            <div className="flex flex-col gap-3 border-b border-stone-300/90 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {PREVIEW_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      activeTab === tab.id
                        ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                        : 'text-zinc-600 hover:bg-stone-100 dark:text-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                {PREVIEW_TABS.find((t) => t.id === activeTab)?.caption}
              </p>
            </div>

            {activeTab === 'workflow' && (
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                <div className="rounded-xl border border-stone-300/90 bg-[#F5F3EE] p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">01 / Goal</span>
                    <span className="font-mono font-semibold text-emerald-600">67%</span>
                  </div>
                  <p className="mt-2 text-sm font-semibold">Become a Full Stack Developer</p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-200 dark:bg-zinc-800">
                    <div className="h-full w-2/3 rounded-full bg-zinc-900 dark:bg-zinc-100" />
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs text-zinc-600 dark:text-zinc-400">
                    <p className="flex items-center gap-1.5 line-through"><Check className="h-3.5 w-3.5 text-emerald-500" /> React & State Architecture</p>
                    <p className="flex items-center gap-1.5 line-through"><Check className="h-3.5 w-3.5 text-emerald-500" /> Express + MongoDB + Redis</p>
                    <p className="flex items-center gap-1.5 text-zinc-800 dark:text-zinc-200">○ Deploy Production Capstone</p>
                  </div>
                </div>

                <div className="rounded-xl border border-stone-300/90 bg-[#F5F3EE] p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">02 / Linked Tasks</span>
                  <div className="mt-3 space-y-2.5">
                    {[
                      { title: 'Configure BullMQ reminder workers', tag: 'HIGH', done: true },
                      { title: 'Write Supertest integration suite', tag: 'URGENT', done: false },
                      { title: 'Schedule system design review', tag: 'MEDIUM', done: false },
                    ].map((t) => (
                      <div key={t.title} className="flex items-center justify-between rounded-lg border border-stone-200/70 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                        <span className={t.done ? 'line-through text-zinc-600 dark:text-zinc-400' : 'font-medium'}>{t.title}</span>
                        <span className="font-mono text-[10px] text-zinc-600 dark:text-zinc-400">{t.tag}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-stone-300/90 bg-[#F5F3EE] p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">03 / Execution Loop</span>
                  <div className="mt-3 space-y-3">
                    <div className="flex items-center justify-between rounded-lg border border-stone-200/70 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                      <div>
                        <p className="text-xs font-medium">Pomodoro Block</p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">Logged to task ledger</p>
                      </div>
                      <span className="font-mono text-sm font-semibold">50:00</span>
                    </div>
                    <div className="flex items-center justify-between rounded-lg border border-stone-200/70 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
                      <div>
                        <p className="text-xs font-medium">Real-time Sync</p>
                        <p className="text-[11px] text-zinc-600 dark:text-zinc-400">Socket.IO + Redis cache</p>
                      </div>
                      <span className="font-mono text-[11px] text-emerald-600">ACTIVE</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'habits' && (
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {[
                  { name: 'Deep Coding (1 hr)', streak: '14d', rate: '93%', activeDays: 13 },
                  { name: 'Morning Strength & Mobility', streak: '9d', rate: '86%', activeDays: 11 },
                ].map((h) => (
                  <div key={h.name} className="rounded-xl border border-stone-300/90 bg-[#F5F3EE] p-4 dark:border-zinc-800 dark:bg-zinc-950">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{h.name}</span>
                      <span className="font-mono text-xs text-amber-600">{h.streak} streak · {h.rate}</span>
                    </div>
                    <div className="mt-3 flex items-center gap-1.5">
                      {Array.from({ length: 14 }).map((_, idx) => (
                        <span
                          key={idx}
                          className={`h-3 flex-1 rounded-sm ${
                            idx >= 14 - h.activeDays ? 'bg-emerald-500' : 'bg-stone-200 dark:bg-zinc-800'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'focus' && (
              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-xl border border-stone-300/90 bg-[#F5F3EE] p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Active Focus Session</p>
                  <p className="mt-2 font-mono text-3xl font-bold">24:18</p>
                  <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">Server-verified timestamps · Single active session lock</p>
                </div>
                <div className="rounded-xl border border-stone-300/90 bg-[#F5F3EE] p-4 dark:border-zinc-800 dark:bg-zinc-950">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Monthly Ledger Summary</p>
                  <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-sm font-semibold">
                    <div>
                      <p className="text-[10px] text-zinc-600 dark:text-zinc-400">INCOME</p>
                      <p className="text-emerald-600">+4,200.00</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-600 dark:text-zinc-400">EXPENSE</p>
                      <p className="text-rose-600">-1,340.50</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-zinc-600 dark:text-zinc-400">NET</p>
                      <p>2,859.50</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Modules Grid */}
      <section id="modules" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="mb-10 max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-zinc-600 dark:text-zinc-400">MODULAR ECOSYSTEM</p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Nine integrated modules engineered to work together
          </h2>
        </div>

        <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-stone-300/90 bg-white divide-y divide-stone-300/80 dark:border-zinc-800 dark:bg-[#131316] dark:divide-zinc-800 md:grid-cols-3 md:divide-x md:divide-y-0">
          {CAPABILITIES.map((cap, i) => {
            const Icon = cap.icon;
            return (
              <div
                key={cap.title}
                className={`p-6 ${i >= 3 ? 'md:border-t md:border-stone-300/90 md:dark:border-zinc-800' : ''}`}
              >
                <Icon className="h-5 w-5 text-zinc-700 dark:text-zinc-300" />
                <h3 className="mt-4 text-sm font-semibold">{cap.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-600 dark:text-zinc-400">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Security & Architecture Strip */}
      <section id="architecture" className="border-t border-stone-300/90 bg-white/60 dark:border-zinc-800 dark:bg-zinc-950/60">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl space-y-2">
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> SECURITY & RELIABILITY FIRST
            </div>
            <h2 className="text-xl font-bold tracking-tight">
              Built with rotating HTTP-only sessions, Redis caching, and background workers
            </h2>
            <p className="text-xs leading-relaxed text-zinc-500 dark:text-zinc-600 dark:text-zinc-400">
              Every query is strictly scoped to your authenticated account, protected against NoSQL injection, and backed by BullMQ queues and Socket.IO real-time rooms.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950"
            >
              {user ? 'Open Dashboard' : 'Create Your Account'} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-stone-300/90 py-6 text-center font-mono text-[11px] text-zinc-600 dark:text-zinc-400 dark:border-zinc-800">
        LifeOS — Personal Productivity Management System
      </footer>
    </div>
  );
}
