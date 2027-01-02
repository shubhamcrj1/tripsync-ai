import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Circle,
  Plus,
  Receipt,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import type { TripDetail } from '../types';

const CATEGORIES = ['FOOD', 'STAY', 'TRANSPORT', 'ACTIVITY', 'SHOPPING', 'GENERAL'] as const;

const CAT_COLORS: Record<string, string> = {
  FOOD: 'bg-rose-500',
  STAY: 'bg-indigo-500',
  TRANSPORT: 'bg-sky-500',
  ACTIVITY: 'bg-teal-500',
  SHOPPING: 'bg-amber-500',
  GENERAL: 'bg-slate-500',
};

interface Props {
  trip: TripDetail;
  onAddExpense: (desc: string, amount: number, category: string) => Promise<void>;
  onToggleSettled: (expenseId: number) => Promise<void>;
  onDeleteExpense: (expenseId: number) => Promise<void>;
}

export function ExpenseView({ trip, onAddExpense, onToggleSettled, onDeleteExpense }: Props) {
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('FOOD');
  const [submitting, setSubmitting] = useState(false);

  const totalSpent = trip.totalSpentInr || trip.expenses.reduce((s, e) => s + e.amountInr, 0);
  const budgetPct = trip.budgetInr > 0 ? Math.min(100, Math.round((totalSpent / trip.budgetInr) * 100)) : 0;
  const remaining = trip.budgetInr - totalSpent;

  const categoryEntries = Object.entries(trip.categoryTotals || {}).sort((a, b) => b[1] - a[1]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!desc.trim() || !Number(amount)) return;
    setSubmitting(true);
    try {
      await onAddExpense(desc.trim(), Number(amount), category);
      setDesc('');
      setAmount('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top KPI + Burn-Down Strip */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-rose-600" />
              Trip Budget Health
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              ₹{Math.round(totalSpent).toLocaleString()}
              <span className="text-sm font-medium text-slate-400 ml-2">
                / ₹{Math.round(trip.budgetInr).toLocaleString()} spent
              </span>
            </div>
          </div>
          <div
            className={`px-3 py-1.5 rounded-full text-xs font-semibold border ${
              remaining >= 0
                ? 'bg-teal-50 border-teal-200 text-teal-700'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {remaining >= 0
              ? `₹${Math.round(remaining).toLocaleString()} remaining`
              : `₹${Math.round(Math.abs(remaining)).toLocaleString()} over budget`}
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                budgetPct > 90 ? 'bg-rose-500' : budgetPct > 70 ? 'bg-amber-500' : 'bg-teal-500'
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
          <div className="flex flex-wrap justify-between gap-2 text-[11px] font-medium text-slate-500">
            <span>{budgetPct}% of budget spent</span>
            <span>
              Planned est. ₹{Math.round(trip.totalEstimatedCostInr).toLocaleString()} (Stays ₹
              {Math.round(trip.totalStayCostInr || 0).toLocaleString()} + Activities ₹
              {Math.round(trip.totalActivityCostInr || 0).toLocaleString()})
            </span>
          </div>
        </div>

        {categoryEntries.length > 0 && (
          <div className="pt-2 border-t border-slate-100 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Spend by Category
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categoryEntries.map(([cat, amt]) => {
                const share = totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0;
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{cat}</span>
                      <span className="text-slate-500">
                        ₹{Math.round(amt).toLocaleString()} ({share}%)
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${CAT_COLORS[cat] || 'bg-slate-500'}`}
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Add Expense + Settlements */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Receipt className="w-4 h-4 text-rose-600" />
              Log Shared Expense
            </h3>
            <span className="text-[11px] font-medium text-slate-400">Idempotent Ledger</span>
          </div>

          <div className="grid sm:grid-cols-12 gap-3">
            <input
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="e.g. Beach shack dinner, Scooter rental"
              className="sm:col-span-6 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
              required
            />
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="sm:col-span-3 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
              required
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sm:col-span-3 px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-rose-500/20 focus:border-rose-400"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
          >
            <Plus className="w-3.5 h-3.5" />
            {submitting ? 'Recording...' : 'Add Expense'}
          </button>
        </form>

        <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-600" />
            Who Pays Whom
          </h3>
          {trip.settlements.length === 0 ? (
            <div className="text-xs text-slate-500 bg-teal-50/60 border border-teal-200/70 rounded-2xl p-4 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0" />
              All unsettled expenses are balanced!
            </div>
          ) : (
            <div className="space-y-2.5">
              {trip.settlements.map((s, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200/70 text-xs"
                >
                  <div className="flex items-center gap-2 font-medium text-slate-800 min-w-0">
                    <span className="truncate">{s.fromUser}</span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{s.toUser}</span>
                  </div>
                  <span className="font-bold text-rose-600 shrink-0">
                    ₹{Math.round(s.amountInr).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Expense Ledger */}
      <div className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">Expense History</h3>
          <span className="text-xs text-slate-400">{trip.expenses.length} entries</span>
        </div>
        {trip.expenses.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400">
            No expenses logged yet. Add your first shared expense above.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {trip.expenses.map((exp) => (
              <div
                key={exp.id}
                className={`px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 transition ${
                  exp.settled ? 'bg-slate-50/60 opacity-75' : 'hover:bg-slate-50/60'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => onToggleSettled(exp.id)}
                    title={exp.settled ? 'Mark as unsettled' : 'Mark as settled'}
                    className="text-slate-400 hover:text-teal-600 transition cursor-pointer shrink-0"
                  >
                    {exp.settled ? (
                      <CheckCircle2 className="w-5 h-5 text-teal-600" />
                    ) : (
                      <Circle className="w-5 h-5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold truncate ${
                        exp.settled ? 'line-through text-slate-500' : 'text-slate-900'
                      }`}
                    >
                      {exp.description}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                      <span>Paid by {exp.paidByName}</span>
                      <span>·</span>
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
                        {exp.category || 'GENERAL'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-bold text-slate-900">
                    ₹{Math.round(exp.amountInr).toLocaleString()}
                  </span>
                  <button
                    onClick={() => onDeleteExpense(exp.id)}
                    title="Delete expense"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
