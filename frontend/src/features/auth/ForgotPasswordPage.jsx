import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authApi } from '../../services/api';
import { Button, Input, Card } from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export default function ForgotPasswordPage() {
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ email }) => {
    setErrorMessage('');
    setStatusMessage('');
    try {
      const res = await authApi.forgotPassword(email);
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(getErrorMessage(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100/80 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md p-7">
        <h1 className="text-lg font-bold">Reset your password</h1>
        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
          Enter your email address and we&apos;ll send a reset link if an account exists.
        </p>

        {statusMessage && (
          <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="mt-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" className="w-full" loading={isSubmitting}>
            Send Reset Link
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-600 dark:text-zinc-400">
          <Link to="/login" className="font-medium text-indigo-600 hover:underline">
            Back to login
          </Link>
        </p>
      </Card>
    </div>
  );
}
