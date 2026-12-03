import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, Globe } from 'lucide-react';
import { authApi } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { Button, Input } from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least 1 uppercase letter')
    .regex(/[a-z]/, 'Include at least 1 lowercase letter')
    .regex(/[0-9]/, 'Include at least 1 number'),
});

export default function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState('');

  const detectedTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
  });

  const onSubmit = async (values) => {
    setServerError('');
    try {
      const res = await authApi.register({
        ...values,
        timezone: detectedTimezone,
      });
      setAuth(res.data);
      navigate('/');
    } catch (err) {
      setServerError(getErrorMessage(err, 'Registration failed'));
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-between bg-[#EFECE6] p-6 dark:bg-[#09090B] sm:p-12">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 font-mono text-xs font-semibold text-white dark:bg-white dark:text-zinc-950">
            LO
          </div>
          <span className="text-sm font-semibold tracking-tight">LifeOS</span>
        </div>

        <div className="mx-auto w-full max-w-sm space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white">
              Create your workspace
            </h1>
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              <Globe className="h-3.5 w-3.5" /> Timezone detected: <span className="font-mono">{detectedTimezone}</span>
            </p>
          </div>

          {serverError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Full Name"
              placeholder="Monish"
              error={errors.name?.message}
              {...register('name')}
            />
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="monish@domain.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Min 8 chars, upper, lower, number"
              error={errors.password?.message}
              {...register('password')}
            />

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Create Account <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </form>

          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-zinc-900 underline-offset-4 hover:underline dark:text-white">
              Sign in
            </Link>
          </p>
        </div>

        <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
          Private by default · Timezone-aware scheduling
        </p>
      </div>

      <div className="relative hidden overflow-hidden bg-zinc-950 p-12 text-zinc-100 lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative z-10 border-b border-zinc-800 pb-4 font-mono text-xs text-zinc-400">
          CONNECTED PRODUCTIVITY GRAPH
        </div>

        <div className="relative z-10 mx-auto max-w-md space-y-6">
          <h2 className="text-3xl font-bold tracking-tight text-white">
            One calm workspace for goals, execution, and reflection.
          </h2>
          <div className="space-y-3 border-l border-zinc-800 pl-4 text-xs text-zinc-400">
            <p><strong className="text-zinc-200">01 / Goals & Milestones:</strong> Progress updates automatically as you complete real work.</p>
            <p><strong className="text-zinc-200">02 / Tasks & Calendar:</strong> Switch seamlessly between list, Kanban board, and time-blocked calendar.</p>
            <p><strong className="text-zinc-200">03 / Habits, Focus & Journal:</strong> Track daily streaks, Pomodoro deep work, expenses, and private reflections.</p>
          </div>
        </div>

        <div className="relative z-10 font-mono text-[11px] text-zinc-400">
          LIFEOS // MODULAR WORKSPACE
        </div>
      </div>
    </div>
  );
}
