import { apiClient } from './apiClient';

const unwrap = (promise) => promise.then((r) => r.data);

export const authApi = {
  register: (data) => unwrap(apiClient.post('/auth/register', data)),
  login: (data) => unwrap(apiClient.post('/auth/login', data)),
  demoLogin: () => unwrap(apiClient.post('/auth/demo-login')),
  googleLogin: (data) => unwrap(apiClient.post('/auth/google', data)),
  refresh: () => unwrap(apiClient.post('/auth/refresh')),
  logout: () => unwrap(apiClient.post('/auth/logout')),
  logoutAll: () => unwrap(apiClient.post('/auth/logout-all')),
  me: () => unwrap(apiClient.get('/auth/me')),
  sessions: () => unwrap(apiClient.get('/auth/sessions')),
  revokeSession: (id) => unwrap(apiClient.delete(`/auth/sessions/${id}`)),
  verifyEmail: (token) => unwrap(apiClient.post('/auth/verify-email', { token })),
  resendVerification: (email) => unwrap(apiClient.post('/auth/resend-verification', { email })),
  forgotPassword: (email) => unwrap(apiClient.post('/auth/forgot-password', { email })),
  resetPassword: (data) => unwrap(apiClient.post('/auth/reset-password', data)),
};

export const usersApi = {
  getMe: () => unwrap(apiClient.get('/users/me')),
  updateMe: (data) => unwrap(apiClient.patch('/users/me', data)),
  changePassword: (data) => unwrap(apiClient.post('/users/change-password', data)),
  deleteMe: (data) => unwrap(apiClient.delete('/users/me', { data })),
};

export const dashboardApi = {
  getSummary: () => unwrap(apiClient.get('/dashboard')),
};

export const tasksApi = {
  list: (params) => unwrap(apiClient.get('/tasks', { params })),
  get: (id) => unwrap(apiClient.get(`/tasks/${id}`)),
  create: (data) => unwrap(apiClient.post('/tasks', data)),
  update: (id, data) => unwrap(apiClient.patch(`/tasks/${id}`, data)),
  complete: (id) => unwrap(apiClient.post(`/tasks/${id}/complete`)),
  duplicate: (id) => unwrap(apiClient.post(`/tasks/${id}/duplicate`)),
  archive: (id) => unwrap(apiClient.post(`/tasks/${id}/archive`)),
  remove: (id) => unwrap(apiClient.delete(`/tasks/${id}`)),
  bulk: (data) => unwrap(apiClient.patch('/tasks/bulk', data)),
  addSubtask: (id, title) => unwrap(apiClient.post(`/tasks/${id}/subtasks`, { title })),
  updateSubtask: (id, subtaskId, data) =>
    unwrap(apiClient.patch(`/tasks/${id}/subtasks/${subtaskId}`, data)),
  deleteSubtask: (id, subtaskId) =>
    unwrap(apiClient.delete(`/tasks/${id}/subtasks/${subtaskId}`)),
};

export const goalsApi = {
  list: (params) => unwrap(apiClient.get('/goals', { params })),
  get: (id) => unwrap(apiClient.get(`/goals/${id}`)),
  create: (data) => unwrap(apiClient.post('/goals', data)),
  update: (id, data) => unwrap(apiClient.patch(`/goals/${id}`, data)),
  remove: (id) => unwrap(apiClient.delete(`/goals/${id}`)),
};

export const milestonesApi = {
  list: (params) => unwrap(apiClient.get('/milestones', { params })),
  create: (data) => unwrap(apiClient.post('/milestones', data)),
  update: (id, data) => unwrap(apiClient.patch(`/milestones/${id}`, data)),
  remove: (id) => unwrap(apiClient.delete(`/milestones/${id}`)),
};

export const habitsApi = {
  list: (params) => unwrap(apiClient.get('/habits', { params })),
  stats: (id) => unwrap(apiClient.get(`/habits/${id}/stats`)),
  create: (data) => unwrap(apiClient.post('/habits', data)),
  update: (id, data) => unwrap(apiClient.patch(`/habits/${id}`, data)),
  remove: (id) => unwrap(apiClient.delete(`/habits/${id}`)),
  complete: (id, data) => unwrap(apiClient.post(`/habits/${id}/complete`, data || {})),
  uncomplete: (id, dateKey) =>
    unwrap(apiClient.delete(`/habits/${id}/complete`, { params: { dateKey } })),
};

export const calendarApi = {
  list: (params) => unwrap(apiClient.get('/calendar', { params })),
  upcoming: () => unwrap(apiClient.get('/calendar/upcoming')),
  create: (data) => unwrap(apiClient.post('/calendar', data)),
  update: (id, data) => unwrap(apiClient.patch(`/calendar/${id}`, data)),
  remove: (id) => unwrap(apiClient.delete(`/calendar/${id}`)),
  scheduleTask: (data) => unwrap(apiClient.post('/calendar/schedule-task', data)),
};

export const notesApi = {
  list: (params) => unwrap(apiClient.get('/notes', { params })),
  get: (id) => unwrap(apiClient.get(`/notes/${id}`)),
  create: (data) => unwrap(apiClient.post('/notes', data)),
  update: (id, data) => unwrap(apiClient.patch(`/notes/${id}`, data)),
  remove: (id) => unwrap(apiClient.delete(`/notes/${id}`)),
};

export const focusApi = {
  active: () => unwrap(apiClient.get('/focus/active')),
  stats: () => unwrap(apiClient.get('/focus/stats')),
  list: (params) => unwrap(apiClient.get('/focus', { params })),
  start: (data) => unwrap(apiClient.post('/focus/start', data)),
  pause: (id) => unwrap(apiClient.post(`/focus/${id}/pause`)),
  resume: (id) => unwrap(apiClient.post(`/focus/${id}/resume`)),
  complete: (id) => unwrap(apiClient.post(`/focus/${id}/complete`)),
  cancel: (id) => unwrap(apiClient.post(`/focus/${id}/cancel`)),
};

export const financeApi = {
  summary: (params) => unwrap(apiClient.get('/finance/summary', { params })),
  listTransactions: (params) => unwrap(apiClient.get('/finance/transactions', { params })),
  createTransaction: (data) => unwrap(apiClient.post('/finance/transactions', data)),
  updateTransaction: (id, data) => unwrap(apiClient.patch(`/finance/transactions/${id}`, data)),
  deleteTransaction: (id) => unwrap(apiClient.delete(`/finance/transactions/${id}`)),
  listBudgets: (params) => unwrap(apiClient.get('/finance/budgets', { params })),
  upsertBudget: (data) => unwrap(apiClient.post('/finance/budgets', data)),
  deleteBudget: (id) => unwrap(apiClient.delete(`/finance/budgets/${id}`)),
};

export const journalApi = {
  list: (params) => unwrap(apiClient.get('/journal', { params })),
  reflections: () => unwrap(apiClient.get('/journal/reflections')),
  create: (data) => unwrap(apiClient.post('/journal', data)),
  update: (id, data) => unwrap(apiClient.patch(`/journal/${id}`, data)),
  remove: (id) => unwrap(apiClient.delete(`/journal/${id}`)),
};

export const notificationsApi = {
  list: (params) => unwrap(apiClient.get('/notifications', { params })),
  markRead: (id) => unwrap(apiClient.patch(`/notifications/${id}/read`)),
  markAllRead: () => unwrap(apiClient.patch('/notifications/read-all')),
  remove: (id) => unwrap(apiClient.delete(`/notifications/${id}`)),
};

export const analyticsApi = {
  overview: (range = '30d') => unwrap(apiClient.get('/analytics', { params: { range } })),
};

export const searchApi = {
  search: (params) => unwrap(apiClient.get('/search', { params })),
};
