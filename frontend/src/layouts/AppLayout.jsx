import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CheckSquare,
  Target,
  Flame,
  Calendar,
  FileText,
  Timer,
  Wallet,
  BookOpen,
  BarChart3,
  Settings,
  Search,
  Plus,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Command,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useUIStore } from '../store/useUIStore';
import { authApi } from '../services/api';
import { disconnectSocket } from '../services/socketClient';
import { NotificationCenter } from '../components/NotificationCenter';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { QuickCreateModal } from '../components/QuickCreateModal';
import { ToastContainer } from '../components/ui/Primitives';
import { cn } from '../utils/cn';

const NAV_GROUPS = [
  {
    label: 'Workspace',
    items: [
      { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/tasks', label: 'Tasks', icon: CheckSquare },
      { to: '/goals', label: 'Goals', icon: Target },
      { to: '/habits', label: 'Habits', icon: Flame },
      { to: '/calendar', label: 'Calendar', icon: Calendar },
    ],
  },
  {
    label: 'Craft & Flow',
    items: [
      { to: '/notes', label: 'Notes', icon: FileText },
      { to: '/focus', label: 'Focus', icon: Timer },
      { to: '/finance', label: 'Finance', icon: Wallet },
      { to: '/journal', label: 'Journal', icon: BookOpen },
    ],
  },
  {
    label: 'System',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppLayout() {
  const { user, clearAuth } = useAuthStore();
  const {
    theme,
    toggleTheme,
    sidebarCollapsed,
    toggleSidebar,
    mobileSidebarOpen,
    setMobileSidebarOpen,
    setSearchOpen,
    openQuickCreate,
  } = useUIStore();
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await authApi.logout();
    } catch {
      // clear client session regardless
    }
    disconnectSocket();
    clearAuth();
    navigate('/login');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-14 items-center justify-between border-b border-stone-300/80 px-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 font-mono text-xs font-semibold text-white dark:bg-white dark:text-zinc-950">
              LO
            </div>
            {!sidebarCollapsed && (
              <div className="flex items-baseline gap-1.5">
                <span className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-white">
                  LifeOS
                </span>
                <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">v1</span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={toggleSidebar}
            className="hidden rounded-md p-1 text-zinc-500 hover:bg-stone-200/80 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white lg:inline-flex"
            aria-label="Toggle sidebar"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            className="rounded-md p-1 text-zinc-500 hover:bg-stone-200/80 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="space-y-5 p-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              {!sidebarCollapsed && (
                <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileSidebarOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'bg-white text-zinc-950 shadow-sm ring-1 ring-stone-300/90 dark:bg-zinc-800 dark:text-white dark:shadow-none dark:ring-zinc-700'
                          : 'text-zinc-700 hover:bg-stone-200/70 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800/60 dark:hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className="border-t border-stone-300/80 p-3 dark:border-zinc-800">
        {!sidebarCollapsed && (
          <div className="mb-2 flex items-center gap-2.5 rounded-lg px-2 py-1.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-stone-300 bg-white text-xs font-semibold text-zinc-800 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">{user?.name}</p>
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">{user?.email}</p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-zinc-600 transition hover:bg-rose-50 hover:text-rose-700 dark:text-zinc-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#EFECE6] dark:bg-[#09090B]">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-stone-300/80 bg-[#F7F5F0] transition-all duration-200 dark:border-zinc-800 dark:bg-[#0D0D10] lg:block',
          sidebarCollapsed ? 'w-16' : 'w-60'
        )}
      >
        {SidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-zinc-950/55 backdrop-blur-[1px]"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[#F7F5F0] dark:bg-[#0D0D10]">{SidebarContent}</aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-300/80 bg-[#F7F5F0]/90 px-4 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0D0D10]/90 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-lg p-1.5 text-zinc-700 hover:bg-stone-200/80 dark:text-zinc-300 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-zinc-600 transition hover:border-stone-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600 sm:w-72"
            >
              <Search className="h-3.5 w-3.5 text-zinc-500 dark:text-zinc-400" />
              <span className="flex-1 text-left">Jump to tasks, notes, goals...</span>
              <kbd className="hidden items-center gap-0.5 rounded border border-stone-300 bg-stone-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 sm:inline-flex">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openQuickCreate('task')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-950 dark:hover:bg-white"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">New Task</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickCreate('note')}
              className="hidden items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-800 transition hover:bg-stone-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:hover:bg-zinc-800 sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Note</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg p-2 text-zinc-600 hover:bg-stone-200/80 hover:text-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <NotificationCenter />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 p-4 sm:p-7">
          <Outlet />
        </main>
      </div>

      <GlobalSearchModal />
      <QuickCreateModal />
      <ToastContainer />
    </div>
  );
}
