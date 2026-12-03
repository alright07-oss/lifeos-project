import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Shield, Monitor, Trash2 } from 'lucide-react';
import { usersApi, authApi } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { useUIStore } from '../../store/useUIStore';
import { Button, Card, Input, Badge } from '../../components/ui/Primitives';
import { formatDateTime, getErrorMessage } from '../../utils/formatters';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  timezone: z
    .string()
    .trim()
    .min(1, 'Timezone is required')
    .refine((tz) => {
      try {
        Intl.DateTimeFormat(undefined, { timeZone: tz });
        return true;
      } catch {
        return false;
      }
    }, 'Enter a valid IANA timezone (e.g. Asia/Kolkata, America/New_York, UTC)'),
  emailNotifications: z.boolean(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password required'),
  newPassword: z
    .string()
    .min(8)
    .regex(/[A-Z]/, 'Include 1 uppercase')
    .regex(/[a-z]/, 'Include 1 lowercase')
    .regex(/[0-9]/, 'Include 1 number'),
});

export default function SettingsPage() {
  const { user, setUser, clearAuth } = useAuthStore();
  const addToast = useUIStore((s) => s.addToast);
  const queryClient = useQueryClient();
  const [deletePassword, setDeletePassword] = useState('');

  const { data: sessionsData } = useQuery({
    queryKey: ['auth', 'sessions'],
    queryFn: authApi.sessions,
  });

  const sessions = sessionsData?.data?.sessions || [];

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    values: {
      name: user?.name || '',
      timezone: user?.timezone || 'UTC',
      emailNotifications: user?.preferences?.emailNotifications ?? true,
    },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
  });

  const updateProfileMut = useMutation({
    mutationFn: (v) =>
      usersApi.updateMe({
        name: v.name,
        timezone: v.timezone,
        preferences: { emailNotifications: v.emailNotifications },
      }),
    onSuccess: (res) => {
      setUser(res.data.user);
      addToast({ title: 'Profile updated', variant: 'success' });
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const changePasswordMut = useMutation({
    mutationFn: usersApi.changePassword,
    onSuccess: () => {
      addToast({ title: 'Password updated. Please sign in again.', variant: 'success' });
      clearAuth();
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const revokeSessionMut = useMutation({
    mutationFn: authApi.revokeSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      addToast({ title: 'Session revoked', variant: 'info' });
    },
  });

  const deleteAccountMut = useMutation({
    mutationFn: () => usersApi.deleteMe({ password: deletePassword || undefined, confirmText: 'DELETE' }),
    onSuccess: () => {
      clearAuth();
      addToast({ title: 'Account deleted', variant: 'info' });
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  return (
    <div className="space-y-6">
      <div className="border-b border-stone-300/90 pb-5 dark:border-zinc-800">
        <h1 className="text-2xl font-bold tracking-tight">Account & Preferences</h1>
        <p className="text-xs text-zinc-600 dark:text-zinc-400">Manage profile, timezone, security, and active device sessions</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold">Profile & Timezone</h2>
          <form onSubmit={profileForm.handleSubmit((v) => updateProfileMut.mutate(v))} className="space-y-4">
            <Input label="Name" error={profileForm.formState.errors.name?.message} {...profileForm.register('name')} />
            <Input label="Timezone (IANA)" placeholder="Asia/Kolkata" {...profileForm.register('timezone')} />
            <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
              <input type="checkbox" {...profileForm.register('emailNotifications')} />
              Receive email digests and critical reminders
            </label>
            <Button type="submit" loading={updateProfileMut.isPending}>Save Changes</Button>
          </form>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
            <h2 className="text-sm font-semibold">Change Password</h2>
          </div>
          <form onSubmit={passwordForm.handleSubmit((v) => changePasswordMut.mutate(v))} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              autoComplete="current-password"
              error={passwordForm.formState.errors.currentPassword?.message}
              {...passwordForm.register('currentPassword')}
            />
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              error={passwordForm.formState.errors.newPassword?.message}
              {...passwordForm.register('newPassword')}
            />
            <Button type="submit" loading={changePasswordMut.isPending}>Update Password</Button>
          </form>
        </Card>
      </div>

      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-zinc-600 dark:text-zinc-400" />
            <h2 className="text-sm font-semibold">Active Devices & Sessions</h2>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => authApi.logoutAll().then(() => clearAuth())}
          >
            Log out all devices
          </Button>
        </div>

        <div className="divide-y divide-stone-200 dark:divide-zinc-800">
          {sessions.map((s) => (
            <div key={s.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">{s.userAgent}</span>
                  {s.isCurrent && <Badge tone="emerald">Current</Badge>}
                </div>
                <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
                  IP: {s.ipAddress || '—'} · Last active: {formatDateTime(s.lastUsedAt)}
                </p>
              </div>
              {!s.isCurrent && (
                <Button size="sm" variant="outline" onClick={() => revokeSessionMut.mutate(s.id)}>
                  Revoke
                </Button>
              )}
            </div>
          ))}
        </div>
      </Card>

      <Card className="border-rose-200/80 dark:border-rose-900/50">
        <h2 className="text-sm font-semibold text-rose-600">Danger Zone — Delete Account</h2>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Permanently deletes your account and all tasks, goals, habits, notes, journal entries, and finance records.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Input
              label="Confirm Password (required for password accounts)"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
            />
          </div>
          <Button variant="danger" onClick={() => deleteAccountMut.mutate()} loading={deleteAccountMut.isPending}>
            <Trash2 className="h-4 w-4" /> Delete Account
          </Button>
        </div>
      </Card>
    </div>
  );
}
