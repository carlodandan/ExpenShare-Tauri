import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, Edit3, Target, Calendar, CheckCircle2 } from 'lucide-react';
import { formatMoney, toMinorUnits, formatDate } from '../utils/format.js';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import ProgressCircle from './ProgressCircle.jsx';

export default function GoalDetailModal({
  goal,
  disableEscape = false,
  onClose,
  onGoalUpdated,
  onEditGoal,
  onDeleteGoal,
}) {
  const { currencySymbol, displayMoney, showToast } = useAppContext();
  const [contributions, setContributions] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);

  useEffect(() => {
    if (disableEscape) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !e.isComposing) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, disableEscape]);

  // Add Funds form state
  const [showAddForm, setShowAddForm] = useState(false);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function loadContributions() {
    try {
      setLoadingHistory(true);
      const list = await window.tauriAPI.goals.listContributions(goal.id);
      setContributions(list);
    } catch (err) {
      console.error('Failed to load contributions:', err);
    } finally {
      setLoadingHistory(false);
    }
  }

  useEffect(() => {
    loadContributions();
  }, [goal.id]);

  async function handleAddFunds(e) {
    e.preventDefault();
    setError('');

    const amountMinor = toMinorUnits(amount);
    if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
      setError('Please enter a valid amount greater than zero.');
      return;
    }
    if (!date) {
      setError('Please select a date.');
      return;
    }

    setSubmitting(true);
    try {
      await window.tauriAPI.goals.addFunds({
        goalId: goal.id,
        amountMinor,
        description: note.trim() || undefined,
        date,
      });

      setAmount('');
      setNote('');
      setShowAddForm(false);
      showToast(`Added ${formatMoney(amountMinor, currencySymbol)} to ${goal.name}.`);
      await loadContributions();
      if (onGoalUpdated) onGoalUpdated();
    } catch (err) {
      setError(err?.message || 'Failed to add funds. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteContribution(contribId) {
    if (!window.confirm('Delete this contribution? The corresponding Miscellaneous expense will also be removed.')) {
      return;
    }

    try {
      await window.tauriAPI.goals.deleteContribution(contribId);
      showToast('Contribution removed.');
      await loadContributions();
      if (onGoalUpdated) onGoalUpdated();
    } catch (err) {
      showToast(err?.message || 'Failed to delete contribution.');
    }
  }

  const isCompleted = goal.remainingAmountMinor <= 0;
  const currentMonthName = new Date().toLocaleString('default', { month: 'long' });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-3 backdrop-blur-xs sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-xl backdrop-blur-md"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-moss-soft text-moss sm:h-9 sm:w-9">
              <Target size={18} strokeWidth={2} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-regular leading-tight sm:text-base">{goal.name}</h2>
              <p className="text-[11px] text-ink-muted sm:text-xs">Savings Goal</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => onEditGoal(goal)}
              aria-label="Edit Goal"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink"
              title="Edit Goal"
            >
              <Edit3 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onDeleteGoal(goal)}
              aria-label="Delete Goal"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-rust-soft hover:text-rust"
              title="Delete Goal"
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink"
              title="Close"
            >
              <X size={17} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Circular Progress & Metrics */}
          <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-line bg-paper/70 p-4 sm:flex-row sm:gap-7">
            <ProgressCircle
              percent={goal.progressPercent}
              size={124}
              strokeWidth={10}
              color={isCompleted ? 'var(--color-moss)' : 'var(--color-denim)'}
            >
              <div className="flex flex-col items-center">
                <span className="tabular text-xl font-bold tracking-tight sm:text-2xl">
                  {goal.progressPercent.toFixed(goal.progressPercent % 1 === 0 ? 0 : 1)}%
                </span>
                {isCompleted ? (
                  <span className="flex items-center gap-1 text-[11px] font-medium text-moss sm:text-xs">
                    <CheckCircle2 size={11} aria-hidden="true" /> Reached
                  </span>
                ) : (
                  <span className="text-[11px] uppercase tracking-wider text-ink-muted">Progress</span>
                )}
              </div>
            </ProgressCircle>

            <div className="w-full min-w-0 flex-1 space-y-2 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-2 border-b border-line pb-1.5">
                <span className="font-sunflower text-[11px] uppercase tracking-wider text-ink-muted sm:text-xs">Saved</span>
                <span className="tabular font-regular text-moss">
                  {displayMoney(goal.currentAmountMinor)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-line pb-1.5">
                <span className="font-sunflower text-[11px] uppercase tracking-wider text-ink-muted sm:text-xs">Target</span>
                <span className="tabular font-regular">
                  {displayMoney(goal.targetAmountMinor)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="font-sunflower text-[11px] uppercase tracking-wider text-ink-muted sm:text-xs">Remaining</span>
                <span className={`tabular font-regular ${isCompleted ? 'text-moss' : 'text-rust'}`}>
                  {isCompleted ? 'Goal Complete' : displayMoney(goal.remainingAmountMinor)}
                </span>
              </div>
            </div>
          </div>

          {/* Add Funds Button / Section */}
          <div>
            {!showAddForm ? (
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-moss px-4 py-2 text-xs font-medium text-white shadow-xs transition-opacity hover:opacity-90 active:opacity-75 sm:text-sm"
              >
                <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
                Add Funds to Goal
              </button>
            ) : (
              <form
                onSubmit={handleAddFunds}
                className="space-y-3 rounded-lg border border-moss/30 bg-moss-soft/40 p-3.5 sm:p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-sunflower text-[11px] font-regular uppercase tracking-wider text-moss sm:text-xs">
                    Add Funds (Records in Miscellaneous)
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setError('');
                    }}
                    className="text-xs text-ink-muted hover:text-ink"
                  >
                    Cancel
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-ink-muted" htmlFor="goal-fund-amount">
                    Amount ({currencySymbol})
                  </label>
                  <input
                    id="goal-fund-amount"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="tabular mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-moss sm:min-h-9 sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-ink-muted" htmlFor="goal-fund-date">
                      Date
                    </label>
                    <input
                      id="goal-fund-date"
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="tabular mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-moss sm:min-h-9 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted" htmlFor="goal-fund-note">
                      Note / Description (optional)
                    </label>
                    <input
                      id="goal-fund-note"
                      type="text"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                      placeholder="e.g. Monthly allocation"
                      className="mt-1 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-moss sm:min-h-9 sm:text-sm"
                    />
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-ink-muted sm:text-xs">
                  This will create an expense under <span className="font-medium text-ink">Miscellaneous</span> for the selected date.
                </p>

                {error && <p className="text-xs font-medium text-rust">{error}</p>}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddForm(false);
                      setError('');
                    }}
                    className="min-h-9 rounded-md border border-line bg-paper px-3 py-1.5 text-xs hover:bg-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-9 rounded-md bg-moss px-4 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {submitting ? 'Saving…' : 'Confirm Deposit'}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Contribution History */}
          <div>
            <h3 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
              Contribution History
            </h3>

            {loadingHistory ? (
              <p className="py-4 text-center text-xs text-ink-muted">Loading history…</p>
            ) : contributions.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line p-4 text-center text-xs text-ink-muted">
                No contributions yet. Add your first funds above!
              </p>
            ) : (
              <div className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-paper/70">
                {contributions.map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-xs transition-colors hover:bg-paper sm:text-sm">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{c.description || 'Added funds'}</p>
                      <p className="tabular mt-0.5 flex items-center gap-1 text-[11px] text-ink-muted sm:text-xs">
                        <Calendar size={11} aria-hidden="true" /> {c.date}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                      <span className="tabular font-regular text-moss">
                        +{displayMoney(c.amountMinor)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteContribution(c.id)}
                        aria-label="Delete contribution"
                        className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-rust-soft hover:text-rust"
                        title="Delete contribution"
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-line bg-paper/40 px-4 py-3 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 rounded-md border border-line bg-paper px-4 py-1.5 text-xs font-medium transition-colors hover:bg-surface sm:text-sm"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
