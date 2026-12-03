import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import {
  Plus,
  List,
  Kanban,
  Calendar as CalIcon,
  Trash2,
  Copy,
  Archive,
  CheckCircle2,
  Search,
  ListChecks,
} from 'lucide-react';
import { tasksApi, goalsApi } from '../../services/api';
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
  Skeleton,
} from '../../components/ui/Primitives';
import { formatShortDate, getErrorMessage } from '../../utils/formatters';

const STATUSES = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED', 'CANCELLED'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'];

const PRIORITY_TONE = {
  LOW: 'slate',
  MEDIUM: 'sky',
  HIGH: 'amber',
  URGENT: 'rose',
};

const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().optional(),
  status: z.enum(STATUSES).default('TODO'),
  priority: z.enum(PRIORITIES).default('MEDIUM'),
  dueDate: z.string().optional(),
  category: z.string().trim().default('General'),
  estimatedMinutes: z.coerce.number().min(0).default(30),
  goalId: z.string().optional(),
  recurrenceFrequency: z.enum(['NONE', 'DAILY', 'WEEKLY', 'MONTHLY']).default('NONE'),
});

export default function TasksPage() {
  const [view, setView] = useState('list'); // list | kanban | calendar
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeTask, setActiveTask] = useState(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState(null);

  const debouncedSearch = useDebounce(search, 300);
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data, isLoading } = useQuery({
    queryKey: ['tasks', { search: debouncedSearch, status: statusFilter, priority: priorityFilter }],
    queryFn: () =>
      tasksApi.list({
        limit: 100,
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
      }),
  });

  const { data: goalsData } = useQuery({
    queryKey: ['goals', 'select'],
    queryFn: () => goalsApi.list({ limit: 50 }),
  });

  const tasks = data?.data?.tasks || [];
  const goals = goalsData?.data?.goals || [];

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['goals'] });
  };

  const form = useForm({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: '',
      category: 'General',
      estimatedMinutes: 30,
      goalId: '',
      recurrenceFrequency: 'NONE',
    },
  });

  const createMut = useMutation({
    mutationFn: (values) =>
      tasksApi.create({
        title: values.title,
        description: values.description || '',
        status: values.status,
        priority: values.priority,
        dueDate: values.dueDate ? new Date(`${values.dueDate}T12:00:00`).toISOString() : undefined,
        category: values.category || 'General',
        estimatedMinutes: values.estimatedMinutes,
        goalId: values.goalId || undefined,
        recurrence: { frequency: values.recurrenceFrequency, interval: 1 },
      }),
    onSuccess: () => {
      invalidateAll();
      addToast({ title: 'Task created', variant: 'success' });
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => tasksApi.update(id, payload),
    onSuccess: (res) => {
      invalidateAll();
      if (activeTask && res?.data?.task?._id === activeTask._id) {
        setActiveTask(res.data.task);
      }
    },
    onError: (err) => addToast({ title: 'Update failed', message: getErrorMessage(err), variant: 'error' }),
  });

  const duplicateMut = useMutation({
    mutationFn: (id) => tasksApi.duplicate(id),
    onSuccess: () => {
      invalidateAll();
      addToast({ title: 'Task duplicated', variant: 'success' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => tasksApi.remove(id),
    onSuccess: () => {
      invalidateAll();
      setActiveTask(null);
      addToast({ title: 'Task deleted', variant: 'info' });
    },
  });

  const bulkMut = useMutation({
    mutationFn: (payload) => tasksApi.bulk(payload),
    onSuccess: () => {
      invalidateAll();
      setSelectedIds([]);
      addToast({ title: 'Bulk action applied', variant: 'success' });
    },
  });

  const addSubtaskMut = useMutation({
    mutationFn: ({ taskId, title }) => tasksApi.addSubtask(taskId, title),
    onSuccess: (res) => {
      invalidateAll();
      setActiveTask(res.data.task);
      setNewSubtaskTitle('');
    },
  });

  const toggleSubtaskMut = useMutation({
    mutationFn: ({ taskId, subtaskId, isCompleted }) =>
      tasksApi.updateSubtask(taskId, subtaskId, { isCompleted }),
    onSuccess: (res) => {
      invalidateAll();
      setActiveTask(res.data.task);
    },
  });

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-stone-300/90 pb-5 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Task Management</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Organize work across List, Kanban Board, and Calendar views</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-stone-300 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
            {[
              { id: 'list', label: 'List', icon: List },
              { id: 'kanban', label: 'Board', icon: Kanban },
              { id: 'calendar', label: 'Calendar', icon: CalIcon },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setView(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                    view === tab.id
                      ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950'
                      : 'text-zinc-600 hover:bg-stone-100 dark:text-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {tab.label}
                </button>
              );
            })}
          </div>

          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Create Task
          </Button>
        </div>
      </div>

      {/* Filters & Bulk Bar */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600 dark:text-zinc-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search tasks by title or tag..."
                className="w-full rounded-lg border border-stone-300 bg-stone-100/80 py-1.5 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            >
              <option value="">All Priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-indigo-600">{selectedIds.length} selected</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  bulkMut.mutate({
                    taskIds: selectedIds,
                    action: 'UPDATE',
                    updates: { status: 'COMPLETED' },
                  })
                }
              >
                Mark Completed
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => bulkMut.mutate({ taskIds: selectedIds, action: 'ARCHIVE' })}
              >
                Archive
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => bulkMut.mutate({ taskIds: selectedIds, action: 'DELETE' })}
              >
                Delete
              </Button>
            </div>
          )}
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No tasks match your filters"
          description="Create your first task to start organizing work and linking it to goals."
          action={<Button onClick={() => setCreateOpen(true)}>Create Task</Button>}
        />
      ) : view === 'list' ? (
        <div className="space-y-2">
          {tasks.map((task) => (
            <Card key={task._id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(task._id)}
                  onChange={() => toggleSelect(task._id)}
                  className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600"
                />
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveTask(task)}
                    className={`text-left text-sm font-semibold hover:text-indigo-600 ${
                      task.status === 'COMPLETED' ? 'line-through text-zinc-600 dark:text-zinc-400' : ''
                    }`}
                  >
                    {task.title}
                  </button>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                    <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
                    <Badge tone={task.status === 'COMPLETED' ? 'emerald' : 'slate'}>{task.status}</Badge>
                    <span>{task.category}</span>
                    {task.dueDate && <span>Due: {formatShortDate(task.dueDate)}</span>}
                    {task.subtasks?.length > 0 && (
                      <span>
                        Subtasks: {task.subtasks.filter((s) => s.isCompleted).length}/{task.subtasks.length}
                      </span>
                    )}
                    {task.goalId?.title && <Badge tone="indigo">{task.goalId.title}</Badge>}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {task.status !== 'COMPLETED' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => updateMut.mutate({ id: task._id, payload: { status: 'COMPLETED' } })}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Complete
                  </Button>
                )}
                <button
                  type="button"
                  onClick={() => duplicateMut.mutate(task._id)}
                  title="Duplicate"
                  className="rounded-lg p-2 text-zinc-600 dark:text-zinc-400 hover:bg-stone-200/70 hover:text-slate-700 dark:hover:bg-zinc-800"
                >
                  <Copy className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => updateMut.mutate({ id: task._id, payload: { isArchived: true } })}
                  title="Archive"
                  className="rounded-lg p-2 text-zinc-600 dark:text-zinc-400 hover:bg-stone-200/70 hover:text-slate-700 dark:hover:bg-zinc-800"
                >
                  <Archive className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteMut.mutate(task._id)}
                  title="Delete"
                  className="rounded-lg p-2 text-zinc-600 dark:text-zinc-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'COMPLETED'].map((colStatus) => {
            const colTasks = tasks.filter((t) => t.status === colStatus);
            return (
              <div
                key={colStatus}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (draggedTaskId) {
                    updateMut.mutate({ id: draggedTaskId, payload: { status: colStatus } });
                    setDraggedTaskId(null);
                  }
                }}
                className="min-h-[400px] rounded-xl border border-stone-300/90 bg-stone-200/70/70 p-3 dark:border-zinc-800 dark:bg-[#131316]/60"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    {colStatus.replace('_', ' ')}
                  </span>
                  <Badge>{colTasks.length}</Badge>
                </div>

                <div className="space-y-2.5">
                  {colTasks.map((t) => (
                    <div
                      key={t._id}
                      draggable
                      onDragStart={() => setDraggedTaskId(t._id)}
                      onClick={() => setActiveTask(t)}
                      className="cursor-grab rounded-lg border border-stone-300 bg-white p-3 shadow-sm transition hover:border-indigo-400 dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{t.title}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge>
                        {t.dueDate && (
                          <span className="text-[10px] text-zinc-600 dark:text-zinc-400">{formatShortDate(t.dueDate)}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card>
          <FullCalendar
            plugins={[dayGridPlugin]}
            initialView="dayGridMonth"
            events={tasks
              .filter((t) => t.dueDate)
              .map((t) => ({
                id: t._id,
                title: t.title,
                date: t.dueDate.slice(0, 10),
                backgroundColor: t.status === 'COMPLETED' ? '#10b981' : '#4f46e5',
              }))}
            eventClick={(info) => {
              const found = tasks.find((t) => t._id === info.event.id);
              if (found) setActiveTask(found);
            }}
            height="auto"
          />
        </Card>
      )}

      {/* Create Task Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Task">
        <form onSubmit={form.handleSubmit((v) => createMut.mutate(v))} className="space-y-4">
          <Input
            label="Title"
            placeholder="Implement REST endpoint"
            error={form.formState.errors.title?.message}
            {...form.register('title')}
          />
          <Textarea label="Description" rows={3} {...form.register('description')} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Status" {...form.register('status')}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
            <Select label="Priority" {...form.register('priority')}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Due Date" type="date" {...form.register('dueDate')} />
            <Input label="Estimated Minutes" type="number" {...form.register('estimatedMinutes')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" {...form.register('category')} />
            <Select label="Recurrence" {...form.register('recurrenceFrequency')}>
              <option value="NONE">None</option>
              <option value="DAILY">Daily</option>
              <option value="WEEKLY">Weekly</option>
              <option value="MONTHLY">Monthly</option>
            </Select>
          </div>
          <Select label="Link to Goal (Optional)" {...form.register('goalId')}>
            <option value="">No linked goal</option>
            {goals.map((g) => (
              <option key={g._id} value={g._id}>{g.title}</option>
            ))}
          </Select>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Save Task</Button>
          </div>
        </form>
      </Modal>

      {/* Task Detail & Subtasks Modal */}
      <Modal
        open={Boolean(activeTask)}
        onClose={() => setActiveTask(null)}
        title={activeTask?.title || 'Task Details'}
      >
        {activeTask && (
          <div className="space-y-4">
            {activeTask.description && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{activeTask.description}</p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Status"
                value={activeTask.status}
                onChange={(e) =>
                  updateMut.mutate({ id: activeTask._id, payload: { status: e.target.value } })
                }
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
              <Select
                label="Priority"
                value={activeTask.priority}
                onChange={(e) =>
                  updateMut.mutate({ id: activeTask._id, payload: { priority: e.target.value } })
                }
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2 border-t border-stone-200 pt-3 dark:border-zinc-800">
              <h3 className="text-xs font-semibold">Subtasks</h3>
              {(activeTask.subtasks || []).map((st) => (
                <label key={st._id} className="flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    checked={st.isCompleted}
                    onChange={(e) =>
                      toggleSubtaskMut.mutate({
                        taskId: activeTask._id,
                        subtaskId: st._id,
                        isCompleted: e.target.checked,
                      })
                    }
                  />
                  <span className={st.isCompleted ? 'line-through text-zinc-600 dark:text-zinc-400' : ''}>
                    {st.title}
                  </span>
                </label>
              ))}
              <div className="flex gap-2 pt-1">
                <input
                  value={newSubtaskTitle}
                  onChange={(e) => setNewSubtaskTitle(e.target.value)}
                  placeholder="Add subtask..."
                  className="flex-1 rounded-lg border border-stone-300 px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <Button
                  size="sm"
                  onClick={() => {
                    if (newSubtaskTitle.trim()) {
                      addSubtaskMut.mutate({ taskId: activeTask._id, title: newSubtaskTitle.trim() });
                    }
                  }}
                >
                  Add
                </Button>
              </div>
            </div>

            <div className="flex justify-between border-t border-stone-200 pt-3 dark:border-zinc-800">
              <Button variant="danger" size="sm" onClick={() => deleteMut.mutate(activeTask._id)}>
                Delete Task
              </Button>
              <Button variant="outline" size="sm" onClick={() => setActiveTask(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
