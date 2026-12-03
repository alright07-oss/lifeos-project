import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Flame, Plus, Check, Pause, Play, Trash2 } from 'lucide-react';
import { habitsApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import {
  Button,
  Card,
  Input,
  Select,
  Modal,
  Badge,
  EmptyState,
  Skeleton,
} from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

const schema = z.object({
  title: z.string().trim().min(1, 'Habit title is required').max(120),
  category: z.string().trim().default('Wellness'),
  frequencyType: z.enum(['DAILY', 'WEEKLY', 'CUSTOM']).default('DAILY'),
  reminderTime: z.string().optional(),
  color: z.string().default('#10b981'),
});

function getLast14DateKeys() {
  const keys = [];
  const formatter = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(formatter.format(d));
  }
  return keys;
}

export default function HabitsPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);
  const last14Keys = getLast14DateKeys();

  const { data, isLoading } = useQuery({
    queryKey: ['habits'],
    queryFn: () => habitsApi.list(),
  });

  const habits = data?.data?.habits || [];

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', category: 'Wellness', frequencyType: 'DAILY', reminderTime: '', color: '#10b981' },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['habits'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMut = useMutation({
    mutationFn: (v) =>
      habitsApi.create({
        ...v,
        reminderTime: v.reminderTime || null,
      }),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Habit created', variant: 'success' });
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const toggleCompleteMut = useMutation({
    mutationFn: (habit) =>
      habit.completedToday ? habitsApi.uncomplete(habit._id) : habitsApi.complete(habit._id),
    onSuccess: invalidate,
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => habitsApi.update(id, payload),
    onSuccess: invalidate,
  });

  const deleteMut = useMutation({
    mutationFn: (id) => habitsApi.remove(id),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Habit deleted', variant: 'info' });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-stone-300/90 pb-5 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Habit Tracker</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Build daily momentum with streak protection and 14-day consistency visualization</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Habit
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : habits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No habits tracked yet"
          description="Create daily habits like Reading, Coding, Exercise, or Meditation."
          action={<Button onClick={() => setCreateOpen(true)}>Create Habit</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {habits.map((h) => {
            const doneSet = new Set(h.recentDateKeys || []);
            return (
              <Card key={h._id} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={h.isPaused}
                      onClick={() => toggleCompleteMut.mutate(h)}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                        h.completedToday
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-stone-200 bg-stone-50 text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-400'
                      }`}
                      title={h.completedToday ? 'Undo completion for today' : 'Complete today'}
                    >
                      <Check className="h-4 w-4" />
                    </button>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold">{h.title}</h2>
                        {h.isPaused && <Badge tone="amber">Paused</Badge>}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400">
                        {h.category} · {h.frequencyType}
                        {h.reminderTime ? ` · ${h.reminderTime}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateMut.mutate({ id: h._id, payload: { isPaused: !h.isPaused } })}
                      className="rounded-lg p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                      title={h.isPaused ? 'Resume habit' : 'Pause habit'}
                    >
                      {h.isPaused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMut.mutate(h._id)}
                      className="rounded-lg p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/30"
                      title="Delete habit"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 14-day dot matrix */}
                <div className="flex items-center justify-between gap-1 rounded-lg border border-stone-200 bg-stone-50/70 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
                  <span className="font-mono text-[10px] text-zinc-600 dark:text-zinc-400">14D</span>
                  <div className="flex items-center gap-1.5">
                    {last14Keys.map((dk) => {
                      const active = doneSet.has(dk);
                      return (
                        <span
                          key={dk}
                          title={dk}
                          className={`h-2.5 w-2.5 rounded-sm transition ${
                            active
                              ? 'bg-emerald-500'
                              : 'bg-stone-200 dark:bg-zinc-800'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-stone-200 text-center dark:divide-zinc-800">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Streak</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-amber-600 dark:text-amber-400">{h.currentStreak}d</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">Best</p>
                    <p className="mt-0.5 font-mono text-sm font-bold">{h.longestStreak}d</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400">30d Rate</p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-emerald-600 dark:text-emerald-400">{h.completionRate30d}%</p>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Habit">
        <form onSubmit={form.handleSubmit((v) => createMut.mutate(v))} className="space-y-4">
          <Input
            label="Habit Name"
            placeholder="Read 20 pages, Code 1 hour, Meditate..."
            error={form.formState.errors.title?.message}
            {...form.register('title')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" {...form.register('category')} />
            <Select label="Frequency" {...form.register('frequencyType')}>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="CUSTOM">Custom Days</option>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Reminder Time (HH:mm)" type="time" {...form.register('reminderTime')} />
            <Input label="Accent Color" type="color" {...form.register('color')} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Create Habit</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
