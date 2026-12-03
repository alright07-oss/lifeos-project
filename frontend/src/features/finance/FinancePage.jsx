import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Trash2, AlertTriangle } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { financeApi } from '../../services/api';
import { useUIStore } from '../../store/useUIStore';
import { Button, Card, Input, Select, Modal, Badge } from '../../components/ui/Primitives';
import { formatAmount, formatShortDate, getErrorMessage } from '../../utils/formatters';

const COLORS = ['#18181b', '#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#0ea5e9'];

const txSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  amount: z.coerce.number().positive('Amount must be positive'),
  category: z.string().trim().min(1, 'Category is required'),
  paymentMethod: z.enum(['CASH', 'CARD', 'UPI', 'BANK_TRANSFER', 'OTHER']).default('CARD'),
  description: z.string().optional(),
  occurredAt: z.string().optional(),
});

const budgetSchema = z.object({
  category: z.string().trim().min(1, 'Category is required'),
  limit: z.coerce.number().positive('Limit must be positive'),
  alertThresholdPct: z.coerce.number().min(1).max(100).default(80),
});

export default function FinancePage() {
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [monthKey, setMonthKey] = useState(currentMonth);
  const [txOpen, setTxOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);

  const queryClient = useQueryClient();
  const addToast = useUIStore((s) => s.addToast);

  const { data: summaryData } = useQuery({
    queryKey: ['finance', 'summary', monthKey],
    queryFn: () => financeApi.summary({ monthKey }),
  });

  const { data: txData } = useQuery({
    queryKey: ['finance', 'transactions', monthKey],
    queryFn: () => financeApi.listTransactions({ monthKey, limit: 50 }),
  });

  const summary = summaryData?.data;
  const transactions = txData?.data?.transactions || [];

  const txForm = useForm({
    resolver: zodResolver(txSchema),
    defaultValues: { type: 'EXPENSE', category: 'Food', paymentMethod: 'CARD' },
  });

  const budgetForm = useForm({
    resolver: zodResolver(budgetSchema),
    defaultValues: { category: 'Food', alertThresholdPct: 80 },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['finance'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const createTxMut = useMutation({
    mutationFn: (v) =>
      financeApi.createTransaction({
        ...v,
        occurredAt: v.occurredAt ? new Date(v.occurredAt).toISOString() : undefined,
      }),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Transaction recorded', variant: 'success' });
      txForm.reset({ type: 'EXPENSE', category: 'Food', paymentMethod: 'CARD' });
      setTxOpen(false);
    },
    onError: (err) => addToast({ title: 'Error', message: getErrorMessage(err), variant: 'error' }),
  });

  const deleteTxMut = useMutation({
    mutationFn: (id) => financeApi.deleteTransaction(id),
    onSuccess: invalidate,
  });

  const upsertBudgetMut = useMutation({
    mutationFn: (v) => financeApi.upsertBudget({ ...v, monthKey }),
    onSuccess: () => {
      invalidate();
      addToast({ title: 'Budget saved', variant: 'success' });
      budgetForm.reset();
      setBudgetOpen(false);
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 border-b border-stone-300/90 pb-5 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Personal Finance</h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Ledger tracking, monthly category budgets, and spending breakdown</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={monthKey}
            onChange={(e) => setMonthKey(e.target.value)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
          />
          <Button variant="outline" onClick={() => setBudgetOpen(true)}>
            Set Budget
          </Button>
          <Button onClick={() => setTxOpen(true)}>
            <Plus className="h-4 w-4" /> Add Entry
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 overflow-hidden rounded-xl border border-stone-300/90 bg-white divide-y divide-stone-300/80 dark:border-zinc-800 dark:bg-[#131316] dark:divide-zinc-800 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Monthly Income</p>
          <p className="mt-2 tabular-nums font-mono text-2xl font-bold text-emerald-600 dark:text-emerald-400">
            +{formatAmount(summary?.income || 0)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Monthly Expenses</p>
          <p className="mt-2 tabular-nums font-mono text-2xl font-bold text-rose-600 dark:text-rose-400">
            -{formatAmount(summary?.expense || 0)}
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-zinc-600 dark:text-zinc-400">Net Balance</p>
          <p className="mt-2 tabular-nums font-mono text-2xl font-bold">
            {formatAmount(summary?.net || 0)}
          </p>
        </div>
      </div>

      {/* Budgets & Expense Chart */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-sm font-semibold">Category Budgets ({monthKey})</h2>
          {(summary?.budgets || []).length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">No budgets set for this month.</p>
          ) : (
            <div className="space-y-4">
              {summary.budgets.map((b) => (
                <div key={b._id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{b.category}</span>
                    <div className="flex items-center gap-2 font-mono">
                      {b.utilizationPct >= b.alertThresholdPct && (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      <span>
                        {formatAmount(b.spent)} / {formatAmount(b.limit)} ({b.utilizationPct}%)
                      </span>
                    </div>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-stone-100 dark:bg-zinc-800">
                    <div
                      className={`h-full rounded-full ${
                        b.utilizationPct >= 100
                          ? 'bg-rose-500'
                          : b.utilizationPct >= b.alertThresholdPct
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, b.utilizationPct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h2 className="mb-3 text-sm font-semibold">Expense Breakdown</h2>
          {(summary?.expenseByCategory || []).length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-600 dark:text-zinc-400">No expenses logged this month.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={summary.expenseByCategory}
                    dataKey="total"
                    nameKey="category"
                    innerRadius={48}
                    outerRadius={88}
                    paddingAngle={2}
                    label={(e) => e.category}
                  >
                    {summary.expenseByCategory.map((entry, idx) => (
                      <Cell key={entry.category} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => formatAmount(val)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Transactions Table */}
      <Card>
        <h2 className="mb-4 text-sm font-semibold">Transaction Ledger</h2>
        {transactions.length === 0 ? (
          <p className="py-6 text-center text-xs text-zinc-600 dark:text-zinc-400">No transactions recorded for {monthKey}.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-stone-200 text-[11px] uppercase tracking-wider text-zinc-600 dark:text-zinc-400 dark:border-zinc-800">
                <tr>
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Description</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4 text-right">Amount</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 dark:divide-zinc-800">
                {transactions.map((tx) => (
                  <tr key={tx._id}>
                    <td className="py-2.5 pr-4 font-mono text-zinc-600 dark:text-zinc-400">{formatShortDate(tx.occurredAt)}</td>
                    <td className="py-2.5 pr-4"><Badge>{tx.category}</Badge></td>
                    <td className="py-2.5 pr-4 text-zinc-600 dark:text-zinc-300">{tx.description || '—'}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-zinc-600 dark:text-zinc-400">{tx.paymentMethod}</td>
                    <td
                      className={`py-2.5 pr-4 text-right font-mono font-semibold tabular-nums ${
                        tx.type === 'INCOME' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {tx.type === 'INCOME' ? '+' : '-'}
                      {formatAmount(tx.amount)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteTxMut.mutate(tx._id)}
                        className="rounded p-1 text-zinc-600 dark:text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal open={txOpen} onClose={() => setTxOpen(false)} title="Record Transaction">
        <form onSubmit={txForm.handleSubmit((v) => createTxMut.mutate(v))} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" {...txForm.register('type')}>
              <option value="EXPENSE">Expense</option>
              <option value="INCOME">Income</option>
            </Select>
            <Input
              label="Amount"
              type="number"
              step="0.01"
              error={txForm.formState.errors.amount?.message}
              {...txForm.register('amount')}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Category" error={txForm.formState.errors.category?.message} {...txForm.register('category')} />
            <Select label="Payment Method" {...txForm.register('paymentMethod')}>
              <option value="CARD">Card</option>
              <option value="UPI">UPI</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="CASH">Cash</option>
              <option value="OTHER">Other</option>
            </Select>
          </div>
          <Input label="Date" type="date" {...txForm.register('occurredAt')} />
          <Input label="Description" {...txForm.register('description')} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTxOpen(false)}>Cancel</Button>
            <Button type="submit" loading={createTxMut.isPending}>Save</Button>
          </div>
        </form>
      </Modal>

      <Modal open={budgetOpen} onClose={() => setBudgetOpen(false)} title={`Set Budget (${monthKey})`}>
        <form onSubmit={budgetForm.handleSubmit((v) => upsertBudgetMut.mutate(v))} className="space-y-4">
          <Input label="Category" {...budgetForm.register('category')} />
          <Input label="Monthly Limit" type="number" step="0.01" {...budgetForm.register('limit')} />
          <Input label="Alert Threshold (%)" type="number" min={1} max={100} {...budgetForm.register('alertThresholdPct')} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setBudgetOpen(false)}>Cancel</Button>
            <Button type="submit" loading={upsertBudgetMut.isPending}>Save Budget</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
