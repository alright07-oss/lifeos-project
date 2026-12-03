import React, { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppRoutes } from './routes/AppRoutes';
import { authApi } from './services/api';
import { useAuthStore } from './store/useAuthStore';
import { connectSocket, disconnectSocket } from './services/socketClient';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function AuthBootstrap({ children }) {
  const { accessToken, setAuth, clearAuth } = useAuthStore();

  useEffect(() => {
    let active = true;
    authApi
      .refresh()
      .then((res) => {
        if (active && res?.data?.accessToken) {
          setAuth(res.data);
        } else if (active) {
          clearAuth();
        }
      })
      .catch(() => {
        if (active) clearAuth();
      });

    return () => {
      active = false;
    };
  }, [setAuth, clearAuth]);

  useEffect(() => {
    if (accessToken) {
      connectSocket(accessToken, queryClient);
    } else {
      disconnectSocket();
    }
  }, [accessToken]);

  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthBootstrap>
          <AppRoutes />
        </AuthBootstrap>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
