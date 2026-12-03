import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, CheckSquare, Target, FileText, BookOpen, Calendar as CalIcon } from 'lucide-react';
import { Modal, Badge } from './ui/Primitives';
import { searchApi } from '../services/api';
import { useUIStore } from '../store/useUIStore';
import { useDebounce } from '../hooks/useDebounce';

const TYPE_META = {
  TASK: { label: 'Task', icon: CheckSquare, path: '/tasks', tone: 'indigo' },
  GOAL: { label: 'Goal', icon: Target, path: '/goals', tone: 'emerald' },
  NOTE: { label: 'Note', icon: FileText, path: '/notes', tone: 'sky' },
  JOURNAL: { label: 'Journal', icon: BookOpen, path: '/journal', tone: 'amber' },
  EVENT: { label: 'Event', icon: CalIcon, path: '/calendar', tone: 'rose' },
};

export function GlobalSearchModal() {
  const { searchOpen, setSearchOpen } = useUIStore();
  const [queryText, setQueryText] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const debouncedQuery = useDebounce(queryText, 300);
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  const { data, isFetching } = useQuery({
    queryKey: ['global-search', debouncedQuery, typeFilter],
    queryFn: () => searchApi.search({ q: debouncedQuery, type: typeFilter, limit: 20 }),
    enabled: searchOpen && debouncedQuery.trim().length > 0,
  });

  const results = data?.data?.results || [];

  const handleSelect = (item) => {
    const meta = TYPE_META[item.entityType];
    setSearchOpen(false);
    setQueryText('');
    if (meta) navigate(meta.path);
  };

  return (
    <Modal open={searchOpen} onClose={() => setSearchOpen(false)} title="Global Search" maxWidth="max-w-2xl">
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-600 dark:text-zinc-400" />
          <input
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search tasks, goals, notes, journal entries, events..."
            className="w-full rounded-lg border border-stone-300 bg-stone-100/80 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {['ALL', 'TASK', 'GOAL', 'NOTE', 'JOURNAL', 'EVENT'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                typeFilter === t
                  ? 'bg-indigo-600 text-white'
                  : 'bg-stone-200/70 text-slate-600 hover:bg-slate-200 dark:bg-zinc-800 dark:text-slate-300'
              }`}
            >
              {t === 'ALL' ? 'All' : TYPE_META[t].label}
            </button>
          ))}
        </div>

        <div className="max-h-80 space-y-2 overflow-y-auto">
          {!debouncedQuery.trim() ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">
              Type to search across your entire LifeOS workspace (Shortcut: Ctrl/Cmd + K)
            </p>
          ) : isFetching ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">Searching...</p>
          ) : results.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">No matching records found.</p>
          ) : (
            results.map((item) => {
              const meta = TYPE_META[item.entityType] || TYPE_META.TASK;
              const Icon = meta.icon;
              return (
                <button
                  key={`${item.entityType}-${item._id}`}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className="flex w-full items-center justify-between rounded-lg border border-stone-200 p-3 text-left transition hover:bg-stone-100/80 dark:border-zinc-800 dark:hover:bg-zinc-800/60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Icon className="h-4 w-4 shrink-0 text-zinc-600 dark:text-zinc-400" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </p>
                      {(item.description || item.plainText || item.content) && (
                        <p className="truncate text-xs text-zinc-600 dark:text-zinc-400">
                          {item.description || item.plainText || item.content}
                        </p>
                      )}
                    </div>
                  </div>
                  <Badge tone={meta.tone}>{meta.label}</Badge>
                </button>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
}
