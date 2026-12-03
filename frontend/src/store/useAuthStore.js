import { create } from 'zustand';

export const useAuthStore = create((set) => ({
  user: null,
  accessToken: null,
  isBootstrapping: true,

  setAuth: ({ user, accessToken }) =>
    set({
      user,
      accessToken,
      isBootstrapping: false,
    }),

  setUser: (user) => set({ user }),

  setAccessToken: (accessToken) => set({ accessToken }),

  setBootstrapping: (isBootstrapping) => set({ isBootstrapping }),

  clearAuth: () =>
    set({
      user: null,
      accessToken: null,
      isBootstrapping: false,
    }),
}));
