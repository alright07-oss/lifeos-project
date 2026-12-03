import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Clock,
  AlertTriangle,
  Calendar as CalIcon,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { dashboardApi, tasksApi } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { useUIStore } from '../../store/useUIStore';
import { Card, Badge, Button, Skeleton, EmptyState } from '../../components/ui/Primitives';
import { formatDateTime, formatShortDate } from '../../utils/formatters';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: dashboardApi.getSummary,
  });

  const completeTaskMut = useMutation({
    mutationFn: (taskId) => tasksApi.complete(taskId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      addToast({ title: 'Task completed', variant: 'success' });
    },
  });

  const summary = data?.data;
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-16 w-full" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const taskCounts = summary?.taskCounts || { total: 0, completed: 0, pending: 0, overdue: 0 };
  const habitsSummary = summary?.habitsSummary || { completionPercentage: 0, currentStreak: 0 };
  const focusSummary = summary?.focusSummary || { todayMinutes: 0, weeklyMinutes: 0 };

  return (
    <div className="space-y-6">
      {/* Editorial Header */}
      <div className="flex flex-col gap-4 border-b border-stone-300/90 pb-5 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-zinc-600 dark:text-zinc-400">
            {todayFormatted}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
            Good day, {user?.name?.split(' ')[0] || 'there'}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => openQuickCreate('task')}>
            <Plus className="h-4 w-4" /> New Task
          </Button>
          <Button variant="outline" onClick={() => openQuickCreate('note')}>
            <Plus className="h-4 w-4" /> Quick Note
          </Button>
        </div>
      </div>

      {/* Unified Hairline Metric Strip */}
      <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-stone-300/90 bg-white divide-y divide-stone-300/80 dark:border-zinc-800 dark:bg-[#131316] dark:divide-zinc-800 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Tasks Done</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">{taskCounts.completed}</span>
            <span className="tabular-nums text-xs text-zinc-600 dark:text-zinc-400">/ {taskCounts.pending} open</span>
          </div>
          {taskCounts.overdue > 0 ? (
            <p className="mt-1.5 flex items-center gap-1 text-[11px] font-medium text-rose-500">
              <AlertTriangle className="h-3 w-3" /> {taskCounts.overdue} overdue
            </p>
          ) : (
            <p className="mt-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">On schedule</p>
          )}
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Habit Consistency</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">{habitsSummary.completionPercentage}%</span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">today</span>
          </div>
          <p className="mt-1.5 text-[11px] text-zinc-600 dark:text-zinc-400">
            Best active streak: <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">{habitsSummary.currentStreak}d</span>
          </p>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Focus Logged</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums font-mono text-2xl font-bold">{focusSummary.todayMinutes}m</span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">today</span>
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">{focusSummary.weeklyMinutes}m past 7 days</p>
        </div>

        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Active Goals</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="tabular-nums text-2xl font-bold">{summary?.activeGoals?.length || 0}</span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">in progress</span>
          </div>
          <Link to="/goals" className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-600 dark:text-zinc-400 dark:hover:text-white">
            Review milestones <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Main Bento Grid */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Weekly Output</h2>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Tasks completed, habits logged, and focus minutes</p>
            </div>
            <Link to="/analytics" className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white">
              Deep Dive <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={summary?.weeklyProductivity || []}>
                <defs>
                  <linearGradient id="taskGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="habitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} strokeOpacity={0.12} />
                <XAxis dataKey="dateKey" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(v) => v.slice(5)} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid rgba(113,113,122,0.2)',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="tasksCompleted" name="Tasks" stroke="#4f46e5" strokeWidth={2} fill="url(#taskGrad)" />
                <Area type="monotone" dataKey="habitsCompleted" name="Habits" stroke="#10b981" strokeWidth={2} fill="url(#habitGrad)" />
                <Area type="monotone" dataKey="focusMinutes" name="Focus (min)" stroke="#f59e0b" strokeWidth={1.75} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Today&apos;s Agenda</h2>
            <Link to="/tasks" className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white">
              View all
            </Link>
          </div>
          {(summary?.todayTasks || []).length === 0 ? (
            <EmptyState
              icon={Clock}
              title="Clear agenda"
              description="No tasks scheduled for today. Add one or pull from your backlog."
            />
          ) : (
            <div className="divide-y divide-stone-200 dark:divide-zinc-800">
              {summary.todayTasks.map((t) => (
                <div key={t._id} className="flex items-center justify-between gap-2.5 py-2.5 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      disabled={t.status === 'COMPLETED'}
                      onClick={() => completeTaskMut.mutate(t._id)}
                      aria-label={`Complete ${t.title}`}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition ${
                        t.status === 'COMPLETED'
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-stone-300 hover:border-zinc-900 dark:border-zinc-700 dark:hover:border-zinc-300'
                      }`}
                    >
                      {t.status === 'COMPLETED' && <Check className="h-3 w-3" />}
                    </button>
                    <div className="min-w-0">
                      <p className={`truncate text-[13px] font-medium ${t.status === 'COMPLETED' ? 'line-through text-zinc-600 dark:text-zinc-400' : ''}`}>
                        {t.title}
                      </p>
                      {t.goalId?.title && (
                        <p className="truncate text-[10px] text-zinc-600 dark:text-zinc-400">{t.goalId.title}</p>
                      )}
                    </div>
                  </div>
                  <Badge tone={t.priority === 'URGENT' || t.priority === 'HIGH' ? 'rose' : 'slate'}>
                    {t.priority}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom 3-Column Section */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Goal Momentum</h2>
            <Link to="/goals" className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white">
              Manage
            </Link>
          </div>
          {(summary?.activeGoals || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">No active goals yet.</p>
          ) : (
            <div className="space-y-4">
              {summary.activeGoals.map((g) => (
                <div key={g._id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate font-medium">{g.title}</span>
                    <span className="font-mono font-semibold">{g.progressPercentage}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-zinc-900 transition-all dark:bg-zinc-100"
                      style={{ width: `${g.progressPercentage}%` }}
                    />
                  </div>
                  <p className="font-mono text-[10px] text-zinc-600 dark:text-zinc-400">Target {formatShortDate(g.targetDate)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold">Upcoming Schedule</h2>
            <Link to="/calendar" className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white">
              Calendar
            </Link>
          </div>
          {(summary?.upcomingEvents || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">Nothing scheduled ahead.</p>
          ) : (
            <div className="space-y-2.5">
              {summary.upcomingEvents.map((ev) => (
                <div key={ev._id} className="flex items-start gap-2.5 rounded-lg border border-stone-200 p-2.5 dark:border-zinc-800">
                  <CalIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-600 dark:text-zinc-400" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium">{ev.title}</p>
                    <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">{formatDateTime(ev.startAt)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-4 text-sm font-semibold">Activity Stream</h2>
          {(summary?.recentActivity || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">No recent activity logged.</p>
          ) : (
            <div className="relative space-y-3 border-l border-stone-200 pl-3.5 dark:border-zinc-800">
              {summary.recentActivity.slice(0, 6).map((act) => (
                <div key={act._id} className="relative text-xs">
                  <span className="absolute -left-[18px] top-1.5 h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-600" />
                  <p className="text-zinc-700 dark:text-zinc-300">{act.summary}</p>
                  <p className="font-mono text-[10px] text-zinc-600 dark:text-zinc-400">{formatDateTime(act.createdAt)}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
