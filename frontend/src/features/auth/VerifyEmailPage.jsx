import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../../services/api';
import { Card } from '../../components/ui/Primitives';
import { getErrorMessage } from '../../utils/formatters';

export default function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const [status, setStatus] = useState('verifying');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Verification token is missing.');
      return;
    }
    authApi
      .verifyEmail(token)
      .then(() => {
        setStatus('success');
        setMessage('Your email has been verified! You can continue to LifeOS.');
      })
      .catch((err) => {
        setStatus('error');
        setMessage(getErrorMessage(err, 'Verification failed'));
      });
  }, [token]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100/80 p-4 dark:bg-zinc-950">
      <Card className="w-full max-w-md space-y-4 p-7 text-center">
        <h1 className="text-lg font-bold">Email Verification</h1>
        <p
          className={`rounded-lg p-3 text-xs ${
            status === 'success'
              ? 'bg-emerald-50 text-emerald-700'
              : status === 'error'
              ? 'bg-rose-50 text-rose-700'
              : 'bg-stone-200/70 text-slate-600'
          }`}
        >
          {message}
        </p>
        <Link to="/" className="inline-block text-xs font-semibold text-indigo-600 hover:underline">
          Continue to Dashboard
        </Link>
      </Card>
    </div>
  );
}
