import React, { useEffect, useState } from 'react';
import { toMinorUnits, todayInputValue } from '../utils/format.js';

const LAST_EXPENSE_CATEGORY_KEY = 'expenshare-last-expense-category';

function resolveInitialOptionId(kind, initial, options) {
  if (initial?.optionId) return initial.optionId;
  if (kind === 'expense' && options?.length) {
    try {
      const saved = Number(localStorage.getItem(LAST_EXPENSE_CATEGORY_KEY));
      if (saved && options.some((o) => o.id === saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
  }
  return options?.[0]?.id ?? '';
}

/**
 * kind: 'income' | 'expense'
 * mode: 'create' | 'edit'
 * For income: options = people [{id, name}]
 * For expense: options = repeatable categories [{id, name}] (fixed categories
 * are edited inline on the dashboard via FixedExpenseRow, not this modal).
 */
export default function TransactionModal({ kind, mode = 'create', initial, options, onCancel, onSubmit }) {
  const [optionId, setOptionId] = useState(() => resolveInitialOptionId(kind, initial, options));
  const [amount, setAmount] = useState(
    initial ? String((initial.amountMinor ?? 0) / 100) : ''
  );
  const [description, setDescription] = useState(initial?.description ?? '');
  const [date, setDate] = useState(() => initial?.date ?? todayInputValue());
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !e.isComposing) onCancel();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const isIncome = kind === 'income';
  const optionLabel = isIncome ? 'Person' : 'Category';
  const title = `${mode === 'edit' ? 'Edit' : 'Add'} ${isIncome ? 'Income' : 'Expense'}`;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const amountMinor = toMinorUnits(amount);
    if (!optionId) {
      setError(`${optionLabel} is required.`);
      return;
    }
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setError('Amount must be greater than zero.');
      return;
    }
    if (!date) {
      setError('Date is required.');
      return;
    }

    setSubmitting(true);
    try {
      if (kind === 'expense' && optionId) {
        try {
          localStorage.setItem(LAST_EXPENSE_CATEGORY_KEY, String(optionId));
        } catch {
          // ignore storage errors
        }
      }
      await onSubmit({ optionId, amountMinor, description, date });
    } catch (err) {
      setError(err?.message || 'Something went wrong. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-3 backdrop-blur-xs sm:p-4">
      <form
        role="dialog"
        aria-modal="true"
        onSubmit={handleSubmit}
        className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-line bg-surface p-4 shadow-xl backdrop-blur-md sm:p-5"
      >
        <h2 className="text-sm font-regular sm:text-base">{title}</h2>

        <label className="mt-3.5 block text-xs font-medium text-ink-muted" htmlFor="tx-option">
          {optionLabel}
        </label>
        <select
          id="tx-option"
          value={optionId}
          onChange={(e) => setOptionId(Number(e.target.value))}
          className="mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs sm:min-h-9 sm:text-sm"
        >
          {(options || []).map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.name}
            </option>
          ))}
        </select>

        <label className="mt-3 block text-xs font-medium text-ink-muted" htmlFor="tx-amount">
          Amount
        </label>
        <input
          id="tx-amount"
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          autoFocus
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="0.00"
          className="tabular mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs sm:min-h-9 sm:text-sm"
        />

        <label className="mt-3 block text-xs font-medium text-ink-muted" htmlFor="tx-description">
          Description
        </label>
        <input
          id="tx-description"
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder={isIncome ? 'e.g. Salary' : 'e.g. Weekly groceries'}
          className="mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs sm:min-h-9 sm:text-sm"
        />

        <label className="mt-3 block text-xs font-medium text-ink-muted" htmlFor="tx-date">
          Date
        </label>
        <input
          id="tx-date"
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="tabular mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs sm:min-h-9 sm:text-sm"
        />

        {error && <p className="mt-3 text-xs text-rust sm:text-sm">{error}</p>}

        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-10 flex-1 rounded-md border border-line px-3.5 py-2 text-xs transition-colors hover:bg-paper active:opacity-70 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="min-h-10 flex-1 rounded-md bg-moss px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 active:opacity-75 disabled:opacity-60 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
          >
            {mode === 'edit' ? 'Save Changes' : `Add ${isIncome ? 'Income' : 'Expense'}`}
          </button>
        </div>
      </form>
    </div>
  );
}
