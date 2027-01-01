import React, { useEffect, useState } from 'react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import { formatDate, monthLabel } from '../utils/format.js';
import UseExtraBudgetModal from '../components/UseExtraBudgetModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';

export default function ExtraBudget() {
  const { displayMoney, dataVersion, notifyDataChanged, showToast } = useAppContext();
  const [history, setHistory] = useState(null);
  const [withdrawals, setWithdrawals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  async function load() {
    const [h, w, cats] = await Promise.all([
      window.tauriAPI.extraBudget.getHistory(),
      window.tauriAPI.extraBudget.listWithdrawals(),
      window.tauriAPI.expenses.listCategories(),
    ]);
    setHistory(h);
    setWithdrawals(w);
    // Filter only repeatable categories (Groceries, Miscellaneous, etc.)
    const repeatable = cats.filter((c) => c.type === 'repeatable');
    setCategories(repeatable);
  }

  useEffect(() => {
    load();
  }, [dataVersion]);

  async function handleWithdraw(payload) {
    // payload contains categoryId, amountMinor, description, month, date
    await window.tauriAPI.extraBudget.withdrawAndExpense(payload);
    setShowModal(false);
    notifyDataChanged();
    showToast('Expense and Extra Budget withdrawal recorded.');
  }

  async function handleDeleteWithdrawal() {
    if (!confirmTarget) return;
    await window.tauriAPI.extraBudget.deleteWithdrawal(confirmTarget.id);
    setConfirmTarget(null);
    notifyDataChanged();
    showToast('Withdrawal removed.');
  }

  if (!history) {
    return <div className="p-6 text-xs text-ink-muted sm:p-8 sm:text-sm">Loading…</div>;
  }

  const contributions = history.monthly.filter((m) => m.netMinor !== 0 || m.adjustmentsMinor !== 0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      <h1 className="text-base font-regular sm:text-lg lg:text-xl">Extra Budget</h1>
      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
        Remaining budget carried over from the current or previous month after all expenses, savings, and other allocations have been accounted for.
      </p>

      <div className="mt-4 rounded-lg border border-line bg-paper/80 px-4 py-5 text-center sm:mt-5 sm:px-6 sm:py-7">
        <p className="font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          Available Balance
        </p>
        <p className="tabular mt-1.5 break-words text-2xl font-regular text-denim sm:mt-2 sm:text-3xl lg:text-4xl">
          {displayMoney(history.balanceMinor)}
        </p>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          disabled={history.balanceMinor <= 0}
          className="mt-4 min-h-10 rounded-md bg-denim px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 active:opacity-75 disabled:cursor-not-allowed disabled:opacity-40 sm:mt-5 sm:min-h-9 sm:text-sm"
        >
          Use Extra Budget
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 lg:grid-cols-2 lg:gap-5">
        <section className="min-w-0 rounded-lg border border-line bg-paper/80 p-4 sm:p-5">
          <h2 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Monthly Contributions
          </h2>
          {contributions.length === 0 ? (
            <p className="py-3 text-xs text-ink-muted sm:text-sm">No monthly history yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {contributions.map((m) => (
                <li key={m.month} className="flex items-center justify-between gap-2 py-2.5 text-xs sm:text-sm">
                  <span className="truncate">{monthLabel(m.month)}</span>
                  <span
                    className={`tabular shrink-0 font-medium ${m.netMinor < 0 ? 'text-rust' : 'text-moss'}`}
                  >
                    {m.netMinor >= 0 ? '+' : ''}
                    {displayMoney(m.netMinor)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="ledger-total-rule mt-2.5 flex items-center justify-between pt-2.5 text-xs font-regular sm:text-sm">
            <span>Total</span>
            <span className="tabular">{displayMoney(history.balanceMinor)}</span>
          </div>
        </section>

        <section className="min-w-0 rounded-lg border border-line bg-paper/80 p-4 sm:p-5">
          <h2 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Withdrawals
          </h2>
          {withdrawals.length === 0 ? (
            <p className="py-3 text-xs text-ink-muted sm:text-sm">No withdrawals recorded.</p>
          ) : (
            <ul className="divide-y divide-line">
              {withdrawals.map((w) => (
                <li key={w.id} className="group flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2.5 text-xs sm:text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{w.description || 'Withdrawal'}</p>
                    <p className="text-[11px] text-ink-muted sm:text-xs">
                      {formatDate(w.date)} · Applied to {monthLabel(w.month)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <span className="tabular text-rust">-{displayMoney(w.amountMinor)}</span>
                    <button
                      type="button"
                      onClick={() => setConfirmTarget(w)}
                      className="min-h-7 px-1.5 py-0.5 text-xs text-rust opacity-100 transition-opacity hover:underline active:opacity-70 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {showModal && (
        <UseExtraBudgetModal
          availableMinor={history.balanceMinor}
          categories={categories}
          onCancel={() => setShowModal(false)}
          onSubmit={handleWithdraw}
        />
      )}

      {confirmTarget && (
        <ConfirmDialog
          title="Delete this withdrawal?"
          description={`${confirmTarget.description || 'Withdrawal'} — ${displayMoney(
            confirmTarget.amountMinor
          )}. This restores the amount to the available balance.`}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={handleDeleteWithdrawal}
        />
      )}
    </div>
  );
}