import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import HomePage from '../features/home/HomePage';
import TasksPage from '../features/tasks/TasksPage';
import HabitsPage from '../features/habits/HabitsPage';
import FinancePage from '../features/finance/FinancePage';
import { sanitizeNoteHtml } from '../utils/sanitizeHtml';
import { useAuthStore } from '../store/useAuthStore';
import { tasksApi, goalsApi, habitsApi, financeApi } from '../services/api';

vi.mock('../services/api', () => ({
  tasksApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    complete: vi.fn(),
    duplicate: vi.fn(),
    remove: vi.fn(),
    bulk: vi.fn(),
    addSubtask: vi.fn(),
    updateSubtask: vi.fn(),
  },
  goalsApi: {
    list: vi.fn(),
  },
  habitsApi: {
    list: vi.fn(),
    create: vi.fn(),
    complete: vi.fn(),
    uncomplete: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
  financeApi: {
    summary: vi.fn(),
    listTransactions: vi.fn(),
    createTransaction: vi.fn(),
    deleteTransaction: vi.fn(),
    upsertBudget: vi.fn(),
  },
}));

function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('HomePage & Core Feature Workflows', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, accessToken: null, isBootstrapping: false });
    vi.clearAllMocks();
  });

  it('renders HomePage with interactive preview tabs and auth links', async () => {
    const user = userEvent.setup();
    renderWithProviders(<HomePage />);

    expect(
      screen.getByText(/one calm operating system for your goals, focus, and daily execution/i)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /start free workspace/i })).toHaveAttribute('href', '/register');

    await user.click(screen.getByRole('button', { name: /14-day streaks/i }));
    expect(screen.getByText(/deep coding \(1 hr\)/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /focus & finance/i }));
    expect(screen.getByText(/monthly ledger summary/i)).toBeInTheDocument();
  });

  it('renders TasksPage, creates a task via modal, and switches to Kanban board', async () => {
    const user = userEvent.setup();
    tasksApi.list.mockResolvedValue({
      data: {
        tasks: [
          {
            _id: 't1',
            title: 'Ship Home Page',
            status: 'TODO',
            priority: 'HIGH',
            category: 'Frontend',
            subtasks: [],
          },
        ],
      },
    });
    goalsApi.list.mockResolvedValue({ data: { goals: [] } });
    tasksApi.create.mockResolvedValue({ data: { task: { _id: 't2', title: 'New Task' } } });

    renderWithProviders(<TasksPage />);

    expect(await screen.findByText('Ship Home Page')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /board/i }));
    expect(screen.getByText(/in progress/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create task/i }));
    await user.type(screen.getByLabelText(/title/i), 'Verify Everything');
    await user.click(screen.getByRole('button', { name: /save task/i }));

    await waitFor(() => {
      expect(tasksApi.create).toHaveBeenCalled();
    });
  });

  it('renders HabitsPage and toggles completion cleanly', async () => {
    const user = userEvent.setup();
    habitsApi.list.mockResolvedValue({
      data: {
        habits: [
          {
            _id: 'h1',
            title: 'Daily Reading',
            category: 'Growth',
            frequencyType: 'DAILY',
            currentStreak: 5,
            longestStreak: 12,
            completionRate30d: 80,
            completedToday: false,
            isPaused: false,
            recentDateKeys: [],
          },
        ],
      },
    });
    habitsApi.complete.mockResolvedValue({ data: { habit: { _id: 'h1' } } });

    renderWithProviders(<HabitsPage />);

    expect(await screen.findByText('Daily Reading')).toBeInTheDocument();
    expect(screen.getByText('5d')).toBeInTheDocument();

    await user.click(screen.getByTitle(/complete today/i));
    await waitFor(() => {
      expect(habitsApi.complete).toHaveBeenCalledWith('h1');
    });
  });

  it('renders FinancePage with neutral decimal formatting (no currency symbols)', async () => {
    financeApi.summary.mockResolvedValue({
      data: {
        income: 4200,
        expense: 1250.5,
        net: 2949.5,
        budgets: [],
        expenseByCategory: [],
      },
    });
    financeApi.listTransactions.mockResolvedValue({
      data: {
        transactions: [
          {
            _id: 'tx1',
            type: 'EXPENSE',
            amount: 45.25,
            category: 'Books',
            description: 'System Design Book',
            paymentMethod: 'CARD',
            occurredAt: '2026-12-03T00:00:00.000Z',
          },
        ],
      },
    });

    renderWithProviders(<FinancePage />);

    expect(await screen.findByText('System Design Book')).toBeInTheDocument();
    expect(screen.getByText(/\+4,200\.00/)).toBeInTheDocument();
    expect(screen.getByText(/-1,250\.50/)).toBeInTheDocument();
    expect(screen.queryByText(/USD|INR/i)).not.toBeInTheDocument();
  });

  it('sanitizes dangerous HTML tags and unquoted event attributes in Notes', () => {
    const dirty = '<p>Hello</p><img src=x onerror=alert(1)><svg onload=alert(1)><a href="javascript:alert(1)">link</a>';
    const clean = sanitizeNoteHtml(dirty);
    expect(clean).toContain('<p>Hello</p>');
    expect(clean).not.toMatch(/onerror|onload|<svg|javascript:/i);
  });
});
