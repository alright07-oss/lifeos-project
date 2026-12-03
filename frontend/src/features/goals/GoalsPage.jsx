import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Target, Plus, Trash2, CheckSquare, Square } from 'lucide-react';
import { goalsApi, milestonesApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import {
  Button,
  Card,
  Input,
  Select,
  Textarea,
  Modal,
  Badge,
  EmptyState,
  Skeleton,
} from '../../components/ui/Primitives';
import { formatShortDate, getErrorMessage } from '../../utils/formatters';

const GOAL_CATEGORIES = ['CAREER', 'EDUCATION', 'HEALTH', 'FITNESS', 'FINANCE', 'PERSONAL_DEV', 'OTHER'];

const schema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(160),
  description: z.string().optional(),
  category: z.enum(GOAL_CATEGORIES).default('CAREER'),
  targetDate: z.string().min(1, 'Target date is required'),
  initialMilestones: z.string().optional(),
});

export default function GoalsPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [milestoneInputs, setMilestoneInputs] = useState({});
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['goals'],
    queryFn: () => goalsApi.list({ limit: 50 }),
  });

  const goals = data?.data?.goals || [];

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { category: 'CAREER', targetDate: '', initialMilestones: '' },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['goals'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createGoalMut = useMutation({
    mutationFn: (values) => {
      const milestones = (values.initialMilestones || '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((title) => ({ title }));

      return goalsApi.create({
        title: values.title,
        description: values.description || '',
        category: values.category,
        targetDate: new Date(values.targetDate).toISOString(),
        milestones,
      });
    },
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Goal created', variant: 'success' });
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const addMilestoneMut = useMutation({
    mutationFn: ({ goalId, title }) => milestonesApi.create({ goalId, title }),
    onSuccess: (_, vars) => {
      invalidate();
      setMilestoneInputs((prev) => ({ ...prev, [vars.goalId]: '' }));
    },
  });

  const toggleMilestoneMut = useMutation({
    mutationFn: ({ id, isCompleted }) => milestonesApi.update(id, { isCompleted }),
    onSuccess: invalidate,
  });

  const deleteGoalMut = useMutation({
    mutationFn: (id) => goalsApi.remove(id),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Goal deleted', variant: 'info' });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Goals & Milestones</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Progress is automatically computed from completed milestones and linked tasks</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Goal
        </Button>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-56" />
          ))}
        </div>
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals yet"
          description="Set a measurable goal like 'Become a Full Stack Developer' and break it into milestones."
          action={<Button onClick={() => setCreateOpen(true)}>Create First Goal</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {goals.map((goal) => (
            <Card key={goal._id} className="flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="indigo">{goal.category}</Badge>
                      <Badge tone={goal.status === 'COMPLETED' ? 'emerald' : 'slate'}>
                        {goal.status}
                      </Badge>
                    </div>
                    <h2 className="mt-2 text-base font-semibold">{goal.title}</h2>
                    {goal.description && (
                      <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">{goal.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteGoalMut.mutate(goal._id)}
                    className="rounded-lg p-1.5 text-zinc-600 dark:text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete Goal"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">Target {formatShortDate(goal.targetDate)}</span>
                    <span className="font-mono font-semibold">{goal.progressPercentage}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-zinc-800">
                    <div
                      className="h-full rounded-full bg-zinc-900 transition-all dark:bg-zinc-100"
                      style={{ width: `${goal.progressPercentage}%` }}
                    />
                  </div>
                </div>

                {/* Milestones */}
                <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-zinc-800">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Milestones</p>
                  {(goal.milestones || []).map((ms) => (
                    <button
                      key={ms._id}
                      type="button"
                      onClick={() =>
                        toggleMilestoneMut.mutate({ id: ms._id, isCompleted: !ms.isCompleted })
                      }
                      className="flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-xs hover:bg-stone-100/80 dark:hover:bg-zinc-800"
                    >
                      {ms.isCompleted ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-zinc-600 dark:text-zinc-400" />
                      )}
                      <span className={ms.isCompleted ? 'line-through text-zinc-600 dark:text-zinc-400' : ''}>
                        {ms.title}
                      </span>
                    </button>
                  ))}

                  <div className="flex gap-2 pt-1">
                    <input
                      value={milestoneInputs[goal._id] || ''}
                      onChange={(e) =>
                        setMilestoneInputs((prev) => ({ ...prev, [goal._id]: e.target.value }))
                      }
                      placeholder="Add milestone..."
                      className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const title = (milestoneInputs[goal._id] || '').trim();
                        if (title) addMilestoneMut.mutate({ goalId: goal._id, title });
                      }}
                    >
                      Add
                    </Button>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Goal">
        <form onSubmit={form.handleSubmit((v) => createGoalMut.mutate(v))} className="space-y-4">
          <Input
            label="Goal Title"
            placeholder="Become a Full Stack Developer"
            error={form.formState.errors.title?.message}
            {...form.register('title')}
          />
          <Textarea label="Description" rows={2} {...form.register('description')} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Category" {...form.register('category')}>
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
            <Input
              label="Target Date"
              type="date"
              error={form.formState.errors.targetDate?.message}
              {...form.register('targetDate')}
            />
          </div>
          <Textarea
            label="Initial Milestones (one per line)"
            rows={4}
            placeholder={"Master React & TypeScript\nBuild Node/Express API\nDeploy Capstone"}
            {...form.register('initialMilestones')}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createGoalMut.isPending}>Create Goal</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
