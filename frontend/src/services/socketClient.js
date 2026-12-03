import { io } from 'socket.io-client';
import { useUIStore } from '../store/useUIStore';

let socket = null;

export function connectSocket(accessToken, queryClient) {
  if (!accessToken) return null;

  if (socket) {
    socket.auth = { token: accessToken };
    if (!socket.connected) socket.connect();
    return socket;
  }

  const socketUrl = import.meta.env.VITE_SOCKET_URL || window.location.origin;
  socket = io(socketUrl, {
    auth: { token: accessToken },
    withCredentials: true,
    transports: ['websocket', 'polling'],
  });

  socket.on('notification:new', ({ notification }) => {
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
    useUIStore.getState().addToast({
      title: notification.title,
      message: notification.message,
      variant: notification.type === 'BUDGET_THRESHOLD' || notification.type === 'TASK_OVERDUE' ? 'warning' : 'info',
    });
  });

  const invalidateDashboardAndTasks = () => {
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['tasks'] });
  };

  socket.on('task:created', invalidateDashboardAndTasks);
  socket.on('task:updated', invalidateDashboardAndTasks);
  socket.on('task:deleted', invalidateDashboardAndTasks);
  socket.on('task:bulk_updated', invalidateDashboardAndTasks);

  const invalidateFocus = () => {
    queryClient.invalidateQueries({ queryKey: ['focus'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  socket.on('focus:started', invalidateFocus);
  socket.on('focus:paused', invalidateFocus);
  socket.on('focus:resumed', invalidateFocus);
  socket.on('focus:completed', invalidateFocus);
  socket.on('focus:cancelled', invalidateFocus);

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
