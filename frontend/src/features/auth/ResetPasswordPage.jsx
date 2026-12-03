import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { authApi } from '../../services/api';
import { Button, Input, Card } from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

const schema = z.object({
  password: z
    .string()
    .min(8, 'Min 8 characters')
    .regex(/[A-Z]/, 'Include 1 uppercase letter')
    .regex(/[a-z]/, 'Include 1 lowercase letter')
    .regex(/[0-9]/, 'Include 1 number'),
});

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async ({ password }) => {
    setError('');
    try {
      await authApi.resetPassword({ token, password });
      setDone(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100/80 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md p-7">
        <h1 className="text-lg font-bold">Choose a new password</h1>
        {done ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-lg bg-emerald-50 p-3 text-xs text-emerald-700">
              Password reset successfully. You can now sign in.
            </p>
            <Link to="/login" className="block text-center text-xs font-semibold text-indigo-600 hover:underline">
              Go to Login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4">
            {error && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
            <Input
              label="New Password"
              type="password"
              autoComplete="new-password"
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" className="w-full" loading={isSubmitting} disabled={!token}>
              Reset Password
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
