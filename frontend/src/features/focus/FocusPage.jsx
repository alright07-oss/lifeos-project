import React, { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Pause, CheckCircle2, XCircle, Timer } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import { focusApi, tasksApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import { Button, Card, Input, Select, Badge } from '../../components/ui/Primitives';
import { formatDurationSeconds, getErrorMessage } from '../../utils/formatters';

export default function FocusPage() {
  const [taskId, setTaskId] = useState('');
  const [label, setLabel] = useState('');
  const [mode, setMode] = useState('POMODORO');
  const [minutes, setMinutes] = useState(25);
  const [tickNow, setTickNow] = useState(Date.now());

  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data: activeData } = useQuery({
    queryKey: ['focus', 'active'],
    queryFn: focusApi.active,
  });

  const { data: statsData } = useQuery({
    queryKey: ['focus', 'stats'],
    queryFn: focusApi.stats,
  });

  const { data: tasksData } = useQuery({
    queryKey: ['tasks', 'focus-select'],
    queryFn: () => tasksApi.list({ limit: 50 }),
  });

  const activeSession = activeData?.data?.session || null;
  const stats = statsData?.data;
  const tasks = (tasksData?.data?.tasks || []).filter((t) => t.status !== 'COMPLETED');

  useEffect(() => {
    if (!activeSession || activeSession.status !== 'ACTIVE') return undefined;
    const id = setInterval(() => setTickNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeSession]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['focus'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  const startMut = useMutation({
    mutationFn: () =>
      focusApi.start({
        taskId: taskId || undefined,
        label: label || undefined,
        mode,
        plannedDurationMinutes: Number(minutes) || 25,
      }),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Focus session started', variant: 'success' });
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const pauseMut = useMutation({ mutationFn: (id) => focusApi.pause(id), onSuccess: invalidate });
  const resumeMut = useMutation({ mutationFn: (id) => focusApi.resume(id), onSuccess: invalidate });
  const completeMut = useMutation({
    mutationFn: (id) => focusApi.complete(id),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Focus session completed!', variant: 'success' });
    },
  });
  const cancelMut = useMutation({ mutationFn: (id) => focusApi.cancel(id), onSuccess: invalidate });

  let elapsedSec = 0;
  if (activeSession) {
    if (activeSession.status === 'PAUSED') {
      elapsedSec = activeSession.elapsedSec || 0;
    } else {
      const startedMs = new Date(activeSession.startedAt).getTime();
      elapsedSec = Math.max(
        0,
        Math.floor((tickNow - startedMs) / 1000) - (activeSession.pausedSec || 0)
      );
    }
  }
  const plannedSec = activeSession ? activeSession.plannedDurationSec : Number(minutes) * 60;
  const remainingSec = activeSession ? Math.max(0, plannedSec - elapsedSec) : plannedSec;
  const progressPct = activeSession && plannedSec > 0 ? Math.min(100, (elapsedSec / plannedSec) * 100) : 0;

  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference - (progressPct / 100) * circumference;

  return (
    <div className="space-y-6">
      <div className="border-b border-stone-300/90 pb-5 dark:border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight">Focus & Pomodoro</h1>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">Server-authoritative deep work sessions synced directly to your task ledger</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="flex flex-col items-center justify-center space-y-6 py-8 lg:col-span-2">
          <div className="flex items-center gap-2">
            <Timer className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
            <Badge tone={activeSession?.status === 'ACTIVE' ? 'emerald' : 'slate'}>
              {activeSession ? `${activeSession.status} · ${activeSession.label}` : 'STANDBY'}
            </Badge>
          </div>

          {/* Precision SVG Dial */}
          <div className="relative flex h-56 w-56 items-center justify-center">
            <svg className="h-full w-full -rotate-90" viewBox="0 0 210 210">
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                className="text-stone-200 dark:text-zinc-800"
              />
              <circle
                cx="105"
                cy="105"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeOffset}
                className="text-zinc-900 transition-all duration-500 dark:text-zinc-100"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="tabular-nums font-mono text-4xl font-semibold tracking-tight">
                {formatDurationSeconds(remainingSec)}
              </span>
              {activeSession && (
                <span className="mt-1 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                  +{formatDurationSeconds(elapsedSec)} logged
                </span>
              )}
            </div>
          </div>

          {!activeSession ? (
            <div className="w-full max-w-md space-y-4">
              <div className="flex justify-center gap-2">
                {[25, 50, 90].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setMinutes(preset)}
                    className={`rounded-md border px-3 py-1 font-mono text-xs transition ${
                      Number(minutes) === preset
                        ? 'border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-950'
                        : 'border-stone-200 text-zinc-600 hover:bg-stone-100 dark:border-zinc-800 dark:text-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {preset}m
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Select label="Mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                  <option value="POMODORO">Pomodoro</option>
                  <option value="CUSTOM">Custom Block</option>
                </Select>
                <Input
                  label="Minutes"
                  type="number"
                  min={1}
                  max={480}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                />
              </div>
              <Select label="Link Task (Optional)" value={taskId} onChange={(e) => setTaskId(e.target.value)}>
                <option value="">Unlinked focus block</option>
                {tasks.map((t) => (
                  <option key={t._id} value={t._id}>{t.title}</option>
                ))}
              </Select>
              <Input
                label="Session Label (Optional)"
                placeholder="Deep work: API optimization"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
              <Button className="w-full" onClick={() => startMut.mutate()} loading={startMut.isPending}>
                <Play className="h-4 w-4" /> Start Focus Session
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {activeSession.status === 'ACTIVE' ? (
                <Button variant="outline" onClick={() => pauseMut.mutate(activeSession._id)}>
                  <Pause className="h-4 w-4" /> Pause
                </Button>
              ) : (
                <Button onClick={() => resumeMut.mutate(activeSession._id)}>
                  <Play className="h-4 w-4" /> Resume
                </Button>
              )}
              <Button onClick={() => completeMut.mutate(activeSession._id)}>
                <CheckCircle2 className="h-4 w-4" /> Complete & Log
              </Button>
              <Button variant="danger" onClick={() => cancelMut.mutate(activeSession._id)}>
                <XCircle className="h-4 w-4" /> Cancel
              </Button>
            </div>
          )}
        </Card>

        <div className="space-y-4">
          <div className="grid grid-cols-2 overflow-hidden rounded-xl border border-stone-300/90 bg-white divide-x divide-stone-300/80 dark:border-zinc-800 dark:bg-[#131316] dark:divide-zinc-800">
            <div className="p-4 text-center">
              <p className="text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Today</p>
              <p className="mt-1 font-mono text-xl font-bold">{stats?.todayMinutes || 0}m</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{stats?.todaySessions || 0} sessions</p>
            </div>
            <div className="p-4 text-center">
              <p className="text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">All Time</p>
              <p className="mt-1 font-mono text-xl font-bold">{stats?.totalMinutes || 0}m</p>
              <p className="text-[11px] text-zinc-600 dark:text-zinc-400">{stats?.totalSessions || 0} sessions</p>
            </div>
          </div>

          <Card>
            <h2 className="mb-3 text-sm font-semibold">Weekly Focus Report (min)</h2>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.weeklyDaily || []}>
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} axisLine={false} tickFormatter={(d) => d.slice(5)} />
                  <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                  <Tooltip />
                  <Bar dataKey="minutes" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
