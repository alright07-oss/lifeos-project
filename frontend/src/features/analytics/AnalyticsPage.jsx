import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { analyticsApi } from '../../services/api';
import { Card, Skeleton } from '../../components/ui/Primitives';

export default function AnalyticsPage() {
  const [range, setRange] = useState('30d');

  const { data, isLoading } = useQuery({
    queryKey: ['analytics', range],
    queryFn: () => analyticsApi.overview(range),
  });

  const analytics = data?.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-stone-300/90 pb-5 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Performance Analytics</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">MongoDB-aggregated productivity, habit consistency, focus distribution, and finance trends</p>
        </div>

        <div className="inline-flex rounded-lg border border-stone-300 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
          {['7d', '30d', '90d'].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition ${
                range === r
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                  : 'text-zinc-600 hover:bg-stone-100 dark:text-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24" />
            ))}
          </div>
          <Skeleton className="h-72" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Task Completion Rate</p>
              <p className="mt-1 text-2xl font-bold text-indigo-600">{analytics?.kpis?.taskCompletionRate || 0}%</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {analytics?.kpis?.completedTasks || 0} / {analytics?.kpis?.totalTasks || 0} tasks
              </p>
            </Card>
            <Card>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Habit Consistency</p>
              <p className="mt-1 text-2xl font-bold text-emerald-600">{analytics?.kpis?.habitConsistencyRate || 0}%</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                Best streak: {analytics?.kpis?.bestLongestStreak || 0}d
              </p>
            </Card>
            <Card>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Goal Completion</p>
              <p className="mt-1 text-2xl font-bold">{analytics?.kpis?.goalCompletionRate || 0}%</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                {analytics?.kpis?.completedGoals || 0} / {analytics?.kpis?.totalGoals || 0} goals
              </p>
            </Card>
            <Card>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">Total Focus Time</p>
              <p className="mt-1 text-2xl font-bold text-amber-600">{analytics?.kpis?.totalFocusMinutes || 0}m</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">Range: {range}</p>
            </Card>
          </div>

          <Card>
            <h2 className="mb-4 text-sm font-semibold">Daily Productivity Trend</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics?.dailyProductivity || []}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.15} />
                  <XAxis dataKey="dateKey" tick={{ fontSize: 10 }} tickFormatter={(d) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="tasksCompleted" name="Tasks" stroke="#6366f1" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="habitsCompleted" name="Habits" stroke="#10b981" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="focusMinutes" name="Focus (m)" stroke="#f59e0b" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="mb-4 text-sm font-semibold">Category Time Distribution (Minutes)</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.categoryTimeDistribution || []}>
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="minutes" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="mb-4 text-sm font-semibold">Income vs Expense Trends</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics?.expenseTrends || []}>
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expense" name="Expense" fill="#ef4444" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
