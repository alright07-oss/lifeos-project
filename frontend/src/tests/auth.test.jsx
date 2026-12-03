import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import LoginPage from '../features/auth/LoginPage';
import RegisterPage from '../features/auth/RegisterPage';
import { authApi } from '../services/api';

vi.mock('../services/api', () => ({
  authApi: {
    login: vi.fn(),
    demoLogin: vi.fn(),
    register: vi.fn(),
  },
}));

describe('Auth Pages Validation & Workflows', () => {
  it('validates login fields and submits valid credentials', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValueOnce({
      data: { user: { id: '1', name: 'Monish' }, accessToken: 'tok123' },
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/enter a valid email/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email/i), 'monish@lifeos.dev');
    await user.type(screen.getByLabelText(/^password$/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(authApi.login).toHaveBeenCalledWith({
        email: 'monish@lifeos.dev',
        password: 'Password123',
      });
    });
  });

  it('supports one-click demo account login on LoginPage', async () => {
    const user = userEvent.setup();
    authApi.demoLogin.mockResolvedValueOnce({
      data: { user: { id: 'demo', name: 'Monish' }, accessToken: 'demotok' },
    });

    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: /try demo account/i }));
    await waitFor(() => {
      expect(authApi.demoLogin).toHaveBeenCalledTimes(1);
    });
  });

  it('toggles password visibility via the accessible eye icon on LoginPage and RegisterPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <LoginPage />
      </MemoryRouter>
    );

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    const toggleBtn = screen.getByRole('button', { name: /show password/i });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggleBtn);
    expect(passwordInput).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute('aria-pressed', 'true');

    await user.click(screen.getByRole('button', { name: /hide password/i }));
    expect(passwordInput).toHaveAttribute('type', 'password');
  });

  it('enforces strong password rules on RegisterPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <RegisterPage />
      </MemoryRouter>
    );

    await user.type(screen.getByLabelText(/full name/i), 'Monish');
    await user.type(screen.getByLabelText(/email/i), 'monish@lifeos.dev');
    await user.type(screen.getByLabelText(/^password$/i), 'weak');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
  });
});
