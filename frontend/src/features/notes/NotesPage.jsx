import React, { useEffect, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pin, Archive, Trash2, Bold, Italic, List, FileText } from 'lucide-react';
import { notesApi, goalsApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import { useDebounce } from '../../hooks/useDebounce';
import { Button, Card, Badge, EmptyState } from '../../components/ui/Primitives';
import { formatShortDate, getErrorMessage } from '../../utils/formatters';
import { sanitizeNoteHtml } from '../../utils/sanitizeHtml';

export default function NotesPage() {
  const [search, setSearch] = useState('');
  const [selectedNote, setSelectedNote] = useState(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('General');
  const [tagsText, setTagsText] = useState('');
  const [goalId, setGoalId] = useState('');
  const [contentHtml, setContentHtml] = useState('');
  const [version, setVersion] = useState(1);
  const [saveState, setSaveState] = useState('Saved');
  const [dirty, setDirty] = useState(false);

  const editorRef = useRef(null);
  const debouncedSearch = useDebounce(search, 300);
  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data } = useQuery({
    queryKey: ['notes', { search: debouncedSearch }],
    queryFn: () => notesApi.list({ limit: 50, search: debouncedSearch || undefined }),
  });

  const { data: goalsData } = useQuery({
    queryKey: ['goals', 'notes'],
    queryFn: () => goalsApi.list({ limit: 50 }),
  });

  const notes = data?.data?.notes || [];
  const goals = goalsData?.data?.goals || [];

  const selectNote = (n) => {
    const safeHtml = sanitizeNoteHtml(n.contentHtml || '');
    setSelectedNote(n);
    setTitle(n.title);
    setCategory(n.category || 'General');
    setTagsText((n.tags || []).join(', '));
    setGoalId(n.goalId?._id || n.goalId || '');
    setContentHtml(safeHtml);
    setVersion(n.version || 1);
    setDirty(false);
    setSaveState('Saved');
    if (editorRef.current) {
      editorRef.current.innerHTML = safeHtml;
    }
  };

  useEffect(() => {
    if (selectedNote && editorRef.current) {
      editorRef.current.innerHTML = sanitizeNoteHtml(selectedNote.contentHtml || '');
    }
  }, [selectedNote?._id]);

  const createMut = useMutation({
    mutationFn: () =>
      notesApi.create({
        title: 'Untitled Note',
        contentHtml: '<p>Start writing...</p>',
        category: 'General',
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      selectNote(res.data.note);
    },
  });

  const saveMut = useMutation({
    mutationFn: ({ id, payload }) => notesApi.update(id, payload),
    onSuccess: (res) => {
      const updated = res.data.note;
      setVersion(updated.version);
      setDirty(false);
      setSaveState('Saved');
      queryClient.invalidateQueries({ queryKey: ['notes'] });
    },
    onError: (err) => {
      setSaveState('Conflict / Error');
      addToast({ title: 'Autosave issue', message: getErrorMessage(err), variant: 'warning' });
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => notesApi.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setSelectedNote(null);
      addToast({ title: 'Note deleted', variant: 'info' });
    },
  });

  // Debounced autosave with optimistic concurrency version
  useEffect(() => {
    if (!selectedNote || !dirty) return undefined;
    setSaveState('Saving...');
    const timer = setTimeout(() => {
      const tags = tagsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      saveMut.mutate({
        id: selectedNote._id,
        payload: {
          title: title || 'Untitled Note',
          contentHtml,
          category: category || 'General',
          tags,
          goalId: goalId || null,
          expectedVersion: version,
        },
      });
    }, 900);

    return () => clearTimeout(timer);
  }, [title, contentHtml, category, tagsText, goalId, dirty, selectedNote]);

  const applyFormat = (cmd) => {
    document.execCommand(cmd, false, null);
    if (editorRef.current) {
      setContentHtml(editorRef.current.innerHTML);
      setDirty(true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Notes</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Rich-text knowledge base with versioned autosave and goal linking</p>
        </div>
        <Button onClick={() => createMut.mutate()} loading={createMut.isPending}>
          <Plus className="h-4 w-4" /> New Note
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="space-y-3 p-4">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search notes..."
            className="w-full rounded-lg border border-stone-300 bg-stone-100/80 px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
          />
          <div className="max-h-[540px] space-y-2 overflow-y-auto">
            {notes.length === 0 ? (
              <p className="py-8 text-center text-xs text-zinc-600 dark:text-zinc-400">No notes yet.</p>
            ) : (
              notes.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => selectNote(n)}
                  className={`w-full rounded-lg border p-3 text-left transition ${
                    selectedNote?._id === n._id
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30'
                      : 'border-stone-200 hover:bg-stone-100/80 dark:border-zinc-800 dark:hover:bg-zinc-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="truncate text-xs font-semibold">{n.title}</span>
                    {n.isPinned && <Pin className="h-3 w-3 shrink-0 text-amber-500" />}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-zinc-600 dark:text-zinc-400">{n.plainText || 'Empty note'}</p>
                  <div className="mt-2 flex items-center justify-between text-[10px] text-zinc-600 dark:text-zinc-400">
                    <Badge>{n.category}</Badge>
                    <span>{formatShortDate(n.updatedAt)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          {!selectedNote ? (
            <EmptyState
              icon={FileText}
              title="Select or create a note"
              description="Rich-text notes autosave automatically with conflict protection."
              action={<Button onClick={() => createMut.mutate()}>Create Note</Button>}
            />
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3 dark:border-zinc-800">
                <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                  {saveState} · v{version}
                </span>
                <div className="flex items-center gap-1.5">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      saveMut.mutate({
                        id: selectedNote._id,
                        payload: {
                          isPinned: !selectedNote.isPinned,
                          expectedVersion: version,
                        },
                      })
                    }
                  >
                    <Pin className="h-3.5 w-3.5" /> {selectedNote.isPinned ? 'Unpin' : 'Pin'}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      saveMut.mutate({ id: selectedNote._id, payload: { isArchived: true } });
                      setSelectedNote(null);
                    }}
                  >
                    <Archive className="h-3.5 w-3.5" /> Archive
                  </Button>
                  <Button size="sm" variant="danger" onClick={() => deleteMut.mutate(selectedNote._id)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <input
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setDirty(true);
                }}
                placeholder="Note title..."
                className="w-full bg-transparent text-xl font-bold focus:outline-none"
              />

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <input
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Category"
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <input
                  value={tagsText}
                  onChange={(e) => {
                    setTagsText(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Tags (comma separated)"
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <select
                  value={goalId}
                  onChange={(e) => {
                    setGoalId(e.target.value);
                    setDirty(true);
                  }}
                  className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="">Link Goal (Optional)</option>
                  {goals.map((g) => (
                    <option key={g._id} value={g._id}>{g.title}</option>
                  ))}
                </select>
              </div>

              {/* Formatting Toolbar */}
              <div className="flex items-center gap-1 rounded-lg border border-stone-300 bg-stone-100/80 p-1.5 dark:border-zinc-700 dark:bg-zinc-950">
                <button
                  type="button"
                  onClick={() => applyFormat('bold')}
                  className="rounded p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-800"
                  title="Bold"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('italic')}
                  className="rounded p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-800"
                  title="Italic"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => applyFormat('insertUnorderedList')}
                  className="rounded p-1.5 hover:bg-slate-200 dark:hover:bg-zinc-800"
                  title="Bullet List"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                ref={editorRef}
                contentEditable
                suppressContentEditableWarning
                onInput={(e) => {
                  setContentHtml(e.currentTarget.innerHTML);
                  setDirty(true);
                }}
                className="min-h-[320px] rounded-xl border border-stone-300 p-4 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none dark:border-zinc-700"
              />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
