import { create } from 'zustand';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('lifeos-theme');
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia?.('(prefers-color-scheme: dark)').matches) return 'dark';
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function applyThemeClass(theme) {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
}

const initialTheme = getInitialTheme();
applyThemeClass(initialTheme);

export const useUIStore = create((set) => ({
  theme: initialTheme,
  sidebarCollapsed: false,
  mobileSidebarOpen: false,
  searchOpen: false,
  quickCreateMode: null, // null | 'task' | 'note'
  toasts: [],

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark';
      applyThemeClass(next);
      try {
        localStorage.setItem('lifeos-theme', next);
      } catch {
        // ignore
      }
      return { theme: next };
    }),

  setTheme: (theme) => {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    applyThemeClass(resolved);
    try {
      localStorage.setItem('lifeos-theme', resolved);
    } catch {
      // ignore
    }
    set({ theme: resolved });
  },

  toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  setSearchOpen: (open) => set({ searchOpen: open }),
  openQuickCreate: (mode) => set({ quickCreateMode: mode }),
  closeQuickCreate: () => set({ quickCreateMode: null }),

  addToast: ({ title, message, variant = 'info' }) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { id, title, message, variant }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
