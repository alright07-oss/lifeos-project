import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, BookOpen, Trash2 } from 'lucide-react';
import { journalApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import { useDebounce } from '../../hooks/useDebounce';
import {
  Button,
  Card,
  Input,
  Select,
  Textarea,
  Modal,
  Badge,
  EmptyState,
} from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

const MOODS = ['HAPPY', 'PRODUCTIVE', 'NEUTRAL', 'STRESSED', 'SAD'];
const MOOD_TONE = {
  HAPPY: 'emerald',
  PRODUCTIVE: 'indigo',
  NEUTRAL: 'slate',
  STRESSED: 'amber',
  SAD: 'rose',
};

const schema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  content: z.string().min(1, 'Journal content is required'),
  mood: z.enum(MOODS).default('NEUTRAL'),
  reflectionType: z.enum(['DAILY', 'WEEKLY', 'MONTHLY']).default('DAILY'),
  dateKey: z.string().optional(),
  tags: z.string().optional(),
});

export default function JournalPage() {
  const [search, setSearch] = useState('');
  const [moodFilter, setMoodFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const debouncedSearch = useDebounce(search, 300);
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['journal', { search: debouncedSearch, mood: moodFilter }],
    queryFn: () =>
      journalApi.list({
        limit: 50,
        search: debouncedSearch || undefined,
        mood: moodFilter || undefined,
      }),
  });

  const { data: reflectionData } = useQuery({
    queryKey: ['journal', 'reflections'],
    queryFn: journalApi.reflections,
  });

  const entries = data?.data?.entries || [];
  const reflections = reflectionData?.data;

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      mood: 'PRODUCTIVE',
      reflectionType: 'DAILY',
      dateKey: new Date().toISOString().slice(0, 10),
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['journal'] });
  };

  const createMut = useMutation({
    mutationFn: (v) =>
      journalApi.create({
        title: v.title,
        content: v.content,
        mood: v.mood,
        reflectionType: v.reflectionType,
        dateKey: v.dateKey || undefined,
        tags: (v.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
      }),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Journal entry saved', variant: 'success' });
      form.reset({
        mood: 'PRODUCTIVE',
        reflectionType: 'DAILY',
        dateKey: new Date().toISOString().slice(0, 10),
      });
      setCreateOpen(false);
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const deleteMut = useMutation({
    mutationFn: (id) => journalApi.remove(id),
    onSuccess: invalidate,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Private Journal</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Reflect daily, track mood trends, and record weekly/monthly reviews</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Entry
        </Button>
      </div>

      {/* Reflection Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Weekly Reflections (Last 7d)</p>
          <p className="mt-1 text-2xl font-bold">{reflections?.weeklyEntriesCount || 0} entries</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(reflections?.weeklyMoods || []).map((m) => (
              <Badge key={m.mood} tone={MOOD_TONE[m.mood]}>
                {m.mood}: {m.count}
              </Badge>
            ))}
          </div>
        </Card>
        <Card>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Monthly Reflections (Last 30d)</p>
          <p className="mt-1 text-2xl font-bold">{reflections?.monthlyEntriesCount || 0} entries</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(reflections?.monthlyMoods || []).map((m) => (
              <Badge key={m.mood} tone={MOOD_TONE[m.mood]}>
                {m.mood}: {m.count}
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="flex flex-col gap-3 p-4 sm:flex-row">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your private journal..."
          className="flex-1 rounded-lg border border-stone-300 bg-stone-100/80 px-3 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
        />
        <select
          value={moodFilter}
          onChange={(e) => setMoodFilter(e.target.value)}
          className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
        >
          <option value="">All Moods</option>
          {MOODS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </Card>

      {entries.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No journal entries yet"
          description="Your journal is completely private. Write your first reflection today."
          action={<Button onClick={() => setCreateOpen(true)}>Write Entry</Button>}
        />
      ) : (
        <div className="space-y-3">
          {entries.map((e) => (
            <Card key={e._id} className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{e.dateKey}</span>
                    <Badge tone={MOOD_TONE[e.mood]}>{e.mood}</Badge>
                    <Badge>{e.reflectionType}</Badge>
                  </div>
                  <h2 className="mt-1 text-base font-semibold">{e.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(e._id)}
                  className="rounded p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <p className="whitespace-pre-line text-sm text-slate-600 dark:text-slate-300">{e.content}</p>
              {e.tags?.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {e.tags.map((t) => (
                    <Badge key={t}>#{t}</Badge>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Write Journal Entry">
        <form onSubmit={form.handleSubmit((v) => createMut.mutate(v))} className="space-y-4">
          <Input label="Title" error={form.formState.errors.title?.message} {...form.register('title')} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Date" type="date" {...form.register('dateKey')} />
            <Select label="Mood" {...form.register('mood')}>
              {MOODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </Select>
            <Select label="Type" {...form.register('reflectionType')}>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </Select>
          </div>
          <Textarea label="Reflection" rows={5} error={form.formState.errors.content?.message} {...form.register('content')} />
          <Input label="Tags (comma separated)" placeholder="gratitude, learning, health" {...form.register('tags')} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Save Entry</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
