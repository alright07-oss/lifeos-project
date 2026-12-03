import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import DashboardPage from '../features/dashboard/DashboardPage';
import { dashboardApi } from '../services/api';

vi.mock('../services/api', () => ({
  dashboardApi: {
    getSummary: vi.fn(),
  },
  tasksApi: {
    complete: vi.fn(),
  },
}));

describe('DashboardPage Component', () => {
  it('renders KPI cards, active goals, and today tasks from dashboard API', async () => {
    dashboardApi.getSummary.mockResolvedValueOnce({
      data: {
        dateKey: '2026-12-03',
        taskCounts: { total: 5, completed: 2, pending: 3, overdue: 1 },
        habitsSummary: { completionPercentage: 75, currentStreak: 6 },
        focusSummary: { todayMinutes: 50, weeklyMinutes: 180 },
        activeGoals: [
          {
            _id: 'g1',
            title: 'Become a Full Stack Developer',
            progressPercentage: 50,
            targetDate: '2026-12-31T00:00:00.000Z',
          },
        ],
        todayTasks: [
          { _id: 't1', title: 'Write Vitest suite', status: 'TODO', priority: 'HIGH' },
        ],
        upcomingEvents: [],
        weeklyProductivity: [],
        recentActivity: [],
      },
    });

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <DashboardPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('75%')).toBeInTheDocument();
    expect(screen.getByText('50m')).toBeInTheDocument();
    expect(screen.getByText('Become a Full Stack Developer')).toBeInTheDocument();
    expect(screen.getByText('Write Vitest suite')).toBeInTheDocument();
  });
});
