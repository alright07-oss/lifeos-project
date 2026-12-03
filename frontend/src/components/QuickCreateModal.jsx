import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Modal, Input, Select, Textarea, Button } from './ui/Primitives';
import { tasksApi, notesApi } from '../services/api';
import { useUIStore } from '../store/useUIStore';
import { getErrorMessage } from '../utils/formatters';

const taskSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(200),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  dueDate: z.string().optional(),
  category: z.string().trim().optional(),
});

const noteSchema = z.object({
  title: z.string().trim().min(1, 'Note title is required').max(200),
  content: z.string().optional(),
  category: z.string().trim().optional(),
});

export function QuickCreateModal() {
  const { quickCreateMode, closeQuickCreate, addToast } = useUIStore();
  const queryClient = useQueryClient();

  const taskForm = useForm({
    resolver: zodResolver(taskSchema),
    defaultValues: { title: '', priority: 'MEDIUM', category: 'General', dueDate: '' },
  });

  const noteForm = useForm({
    resolver: zodResolver(noteSchema),
    defaultValues: { title: '', content: '', category: 'General' },
  });

  const createTaskMutation = useMutation({
    mutationFn: (values) =>
      tasksApi.create({
        ...values,
        dueDate: values.dueDate ? new Date(`${values.dueDate}T12:00:00`).toISOString() : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ title: 'Task created', variant: 'success' });
      taskForm.reset();
      closeQuickCreate();
    },
    onError: (err) => addToast({ title: 'Failed', message: getErrorMessage(err), variant: 'error' }),
  });

  const createNoteMutation = useMutation({
    mutationFn: (values) =>
      notesApi.create({
        title: values.title,
        contentHtml: `<p>${values.content || ''}</p>`,
        category: values.category || 'General',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      addToast({ title: 'Note created', variant: 'success' });
      noteForm.reset();
      closeQuickCreate();
    },
    onError: (err) => addToast({ title: 'Failed', message: getErrorMessage(err), variant: 'error' }),
  });

  return (
    <Modal
      open={Boolean(quickCreateMode)}
      onClose={closeQuickCreate}
      title={quickCreateMode === 'note' ? 'Quick Create Note' : 'Quick Create Task'}
    >
      {quickCreateMode === 'task' && (
        <form onSubmit={taskForm.handleSubmit((v) => createTaskMutation.mutate(v))} className="space-y-4">
          <Input
            label="Task Title"
            placeholder="e.g. Review React Query architecture"
            error={taskForm.formState.errors.title?.message}
            {...taskForm.register('title')}
          />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Priority" {...taskForm.register('priority')}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </Select>
            <Input label="Due Date" type="date" {...taskForm.register('dueDate')} />
          </div>
          <Input label="Category" placeholder="Work, Study, Health..." {...taskForm.register('category')} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeQuickCreate}>
              Cancel
            </Button>
            <Button type="submit" loading={createTaskMutation.isPending}>
              Create Task
            </Button>
          </div>
        </form>
      )}

      {quickCreateMode === 'note' && (
        <form onSubmit={noteForm.handleSubmit((v) => createNoteMutation.mutate(v))} className="space-y-4">
          <Input
            label="Note Title"
            placeholder="Quick thought or meeting note"
            error={noteForm.formState.errors.title?.message}
            {...noteForm.register('title')}
          />
          <Input label="Category" placeholder="General, Ideas, Learning..." {...noteForm.register('category')} />
          <Textarea label="Content" rows={4} placeholder="Write something..." {...noteForm.register('content')} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={closeQuickCreate}>
              Cancel
            </Button>
            <Button type="submit" loading={createNoteMutation.isPending}>
              Save Note
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
