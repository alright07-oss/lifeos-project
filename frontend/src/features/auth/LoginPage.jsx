import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowRight, CheckCircle2, Flame, Timer } from 'lucide-react';
import { authApi } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import { Button, Input } from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [serverError, setServerError] = useState('');
  const [demoLoading, setDemoLoading] = useState(false);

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
      const res = await authApi.login(values);
      setAuth(res.data);
      navigate('/');
    } catch (err) {
      setServerError(getErrorMessage(err, 'Invalid credentials'));
    }
  };

  const handleDemoLogin = async () => {
    setServerError('');
    setDemoLoading(true);
    try {
      const res = await authApi.demoLogin();
      setAuth(res.data);
      navigate('/');
    } catch (err) {
      setServerError(getErrorMessage(err, 'Demo login unavailable'));
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left Form Column */}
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
              Sign in to your workspace
            </h1>
            <p className="mt-1.5 text-xs text-zinc-600 dark:text-zinc-400">
              Pick up where you left off across goals, tasks, and focus blocks.
            </p>
          </div>

          {serverError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input
              label="Email"
              type="email"
              autoComplete="email"
              placeholder="you@domain.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
            />

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-600 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                Forgot password?
              </Link>
            </div>

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign In <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </form>

          <div className="space-y-2.5 border-t border-stone-300/90 pt-4 dark:border-zinc-800">
            <Button
              type="button"
              variant="outline"
              className="w-full"
              loading={demoLoading}
              onClick={handleDemoLogin}
            >
              Try Demo Account (Monish)
            </Button>
            <p className="text-center font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
              demo@lifeos.app / Demo@1234
            </p>
          </div>

          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            New to LifeOS?{' '}
            <Link to="/register" className="font-semibold text-zinc-900 underline-offset-4 hover:underline dark:text-white">
              Create an account
            </Link>
          </p>
        </div>

        <p className="font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
          Personal Productivity Operating System
        </p>
      </div>

      {/* Right Editorial Showcase */}
      <div className="relative hidden overflow-hidden bg-zinc-950 p-12 text-zinc-100 lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid-subtle pointer-events-none absolute inset-0 opacity-60" />
        <div className="relative z-10 flex items-center justify-between border-b border-zinc-800 pb-4">
          <span className="font-mono text-xs text-zinc-400">SYSTEM OVERVIEW</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> SYNCED
          </span>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-md space-y-4">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-5 backdrop-blur">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span>ACTIVE GOAL</span>
              <span className="font-mono text-emerald-400">68%</span>
            </div>
            <p className="mt-1.5 text-sm font-semibold text-white">Ship Full-Stack Capstone</p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-800">
              <div className="h-full w-2/3 rounded-full bg-emerald-400" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Timer className="h-3.5 w-3.5 text-indigo-400" /> Focus Block
              </div>
              <p className="mt-2 font-mono text-xl font-semibold text-white">25:00</p>
              <p className="mt-0.5 text-[11px] text-zinc-400">JWT Auth Rotation</p>
            </div>

            <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-4">
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> Daily Habit
              </div>
              <p className="mt-2 font-mono text-xl font-semibold text-white">14d</p>
              <p className="mt-0.5 text-[11px] text-zinc-400">Deep Coding Streak</p>
            </div>
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 p-4">
            <div className="flex items-center gap-2.5 text-xs text-zinc-200">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>Tasks, habits, calendar, notes, and focus — connected in one place.</span>
            </div>
          </div>
        </div>

        <p className="relative z-10 max-w-md text-xs leading-relaxed text-zinc-400">
          Designed for deliberate daily execution: link milestones to tasks, block time on your calendar, and review real progress without clutter.
        </p>
      </div>
    </div>
  );
}
