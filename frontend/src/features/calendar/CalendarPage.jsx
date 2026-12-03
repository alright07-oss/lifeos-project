import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import { Plus, Calendar as CalIcon, Trash2 } from 'lucide-react';
import { calendarApi, tasksApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import { Button, Card, Input, Select, Textarea, Modal, Badge } from '../../components/ui/Primitives';
import { formatDateTime, getErrorMessage } from '../../utils/formatters';

const eventSchema = z.object({
  title: z.string().trim().min(1, 'Title is required'),
  startAt: z.string().min(1, 'Start time is required'),
  endAt: z.string().min(1, 'End time is required'),
  category: z.string().default('General'),
  description: z.string().optional(),
  taskId: z.string().optional(),
  reminderMinutesBefore: z.coerce.number().min(0).default(15),
  color: z.string().default('#3b82f6'),
});

export default function CalendarPage() {
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['calendar'],
    queryFn: () => calendarApi.list({ includeTasks: true }),
  });

  const { data: tasksData } = useQuery({
    queryKey: ['tasks', 'calendar-select'],
    queryFn: () => tasksApi.list({ limit: 50 }),
  });

  const events = data?.data?.events || [];
  const taskDeadlines = data?.data?.taskDeadlines || [];
  const tasks = tasksData?.data?.tasks || [];

  const form = useForm({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: '',
      startAt: '',
      endAt: '',
      category: 'General',
      reminderMinutesBefore: 15,
      color: '#3b82f6',
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['calendar'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const createMut = useMutation({
    mutationFn: (v) =>
      calendarApi.create({
        ...v,
        startAt: new Date(v.startAt).toISOString(),
        endAt: new Date(v.endAt).toISOString(),
        taskId: v.taskId || undefined,
      }),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Event scheduled', variant: 'success' });
      form.reset();
      setCreateOpen(false);
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => calendarApi.update(id, payload),
    onSuccess: invalidate,
  });

  const deleteMut = useMutation({
    mutationFn: (id) => calendarApi.remove(id),
    onSuccess: () => {
      invalidate();
      setSelectedEvent(null);
      addToast({ title: 'Event removed', variant: 'info' });
    },
  });

  const fcEvents = [
    ...events.map((ev) => ({
      id: ev._id,
      title: ev.title,
      start: ev.startAt,
      end: ev.endAt,
      allDay: ev.allDay,
      backgroundColor: ev.color || '#3b82f6',
      extendedProps: { kind: 'EVENT', raw: ev },
    })),
    ...taskDeadlines.map((t) => ({
      id: `task-${t._id}`,
      title: `Deadline: ${t.title}`,
      start: t.dueDate,
      allDay: true,
      backgroundColor: t.status === 'COMPLETED' ? '#10b981' : '#f59e0b',
      extendedProps: { kind: 'TASK', raw: t },
    })),
  ];

  const handleDateClick = (info) => {
    const startISO = `${info.dateStr.slice(0, 10)}T09:00`;
    const endISO = `${info.dateStr.slice(0, 10)}T10:00`;
    form.setValue('startAt', startISO);
    form.setValue('endAt', endISO);
    setCreateOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Calendar & Scheduling</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Schedule events, time-block tasks, and view deadlines across Month/Week/Day views</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Event
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-4">
        <Card className="xl:col-span-3">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay',
            }}
            editable
            selectable
            events={fcEvents}
            dateClick={handleDateClick}
            eventDrop={(info) => {
              if (info.event.extendedProps.kind === 'EVENT') {
                updateMut.mutate({
                  id: info.event.id,
                  payload: {
                    startAt: info.event.start.toISOString(),
                    endAt: (info.event.end || info.event.start).toISOString(),
                  },
                });
              }
            }}
            eventClick={(info) => {
              if (info.event.extendedProps.kind === 'EVENT') {
                setSelectedEvent(info.event.extendedProps.raw);
              }
            }}
            height="auto"
          />
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <CalIcon className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-semibold">Upcoming Events</h2>
          </div>
          {events.length === 0 ? (
            <p className="text-xs text-zinc-600 dark:text-zinc-400">No scheduled events yet. Click any calendar date to schedule.</p>
          ) : (
            <div className="space-y-2.5">
              {events.slice(0, 8).map((ev) => (
                <button
                  key={ev._id}
                  type="button"
                  onClick={() => setSelectedEvent(ev)}
                  className="w-full rounded-lg border border-stone-200 p-2.5 text-left hover:bg-stone-100/80 dark:border-zinc-800 dark:hover:bg-zinc-800"
                >
                  <p className="truncate text-xs font-semibold">{ev.title}</p>
                  <p className="mt-0.5 text-[11px] text-zinc-600 dark:text-zinc-400">{formatDateTime(ev.startAt)}</p>
                  <Badge className="mt-1">{ev.category}</Badge>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Event">
        <form onSubmit={form.handleSubmit((v) => createMut.mutate(v))} className="space-y-4">
          <Input label="Event Title" error={form.formState.errors.title?.message} {...form.register('title')} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Start" type="datetime-local" error={form.formState.errors.startAt?.message} {...form.register('startAt')} />
            <Input label="End" type="datetime-local" error={form.formState.errors.endAt?.message} {...form.register('endAt')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" {...form.register('category')} />
            <Input label="Reminder (min before)" type="number" {...form.register('reminderMinutesBefore')} />
          </div>
          <Select label="Link Task (Optional)" {...form.register('taskId')}>
            <option value="">None</option>
            {tasks.map((t) => (
              <option key={t._id} value={t._id}>{t.title}</option>
            ))}
          </Select>
          <Textarea label="Description" rows={2} {...form.register('description')} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createMut.isPending}>Save Event</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title || 'Event'}
      >
        {selectedEvent && (
          <div className="space-y-3 text-xs">
            <p className="text-zinc-600 dark:text-zinc-400">
              {formatDateTime(selectedEvent.startAt)} &rarr; {formatDateTime(selectedEvent.endAt)}
            </p>
            {selectedEvent.description && <p>{selectedEvent.description}</p>}
            {selectedEvent.taskId?.title && (
              <p className="font-medium text-indigo-600">Linked Task: {selectedEvent.taskId.title}</p>
            )}
            <div className="flex justify-between pt-3">
              <Button variant="danger" size="sm" onClick={() => deleteMut.mutate(selectedEvent._id)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete Event
              </Button>
              <Button variant="outline" size="sm" onClick={() => setSelectedEvent(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
