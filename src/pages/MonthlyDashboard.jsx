import React, { useCallback, useEffect, useState } from 'react';
import { currentMonthKey, shiftMonth } from '../utils/format.js';
import { shouldIgnoreShortcut } from '../utils/shortcuts.js';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import MonthSelector from '../components/MonthSelector.jsx';
import SummaryCard from '../components/SummaryCard.jsx';
import IncomeSection from '../components/IncomeSection.jsx';
import ExpenseSection from '../components/ExpenseSection.jsx';
import AddTransactionButton from '../components/AddTransactionButton.jsx';
import TransactionModal from '../components/TransactionModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import ExportMenu from '../components/ExportMenu.jsx';

export default function MonthlyDashboard() {
  const { people, currencySymbol, displayMoney, dataVersion, notifyDataChanged, showToast } = useAppContext();
  const [month, setMonth] = useState(() => currentMonthKey());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const monthly = await window.tauriAPI.dashboard.getMonthly(month);
      setData(monthly);
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    load();
  }, [load, dataVersion]);

  useEffect(() => {
    function onKeyDown(e) {
      if (modal || confirmTarget) return;
      if (shouldIgnoreShortcut(e)) return;

      if (e.key === '[') {
        setMonth((m) => shiftMonth(m, -1));
      } else if (e.key === ']') {
        setMonth((m) => shiftMonth(m, 1));
      } else if ((e.key === 'n' || e.key === 'N') && data?.expenseCategories) {
        const repeatableCategories = data.expenseCategories.filter(
          (c) => c.type === 'repeatable' && c.isActive !== 0
        );
        setModal({ kind: 'expense', mode: 'create', options: repeatableCategories });
      } else if ((e.key === 'i' || e.key === 'I') && people?.length) {
        setModal({ kind: 'income', mode: 'create', options: people });
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modal, confirmTarget, data, people]);

  function openAddIncome() {
    setModal({ kind: 'income', mode: 'create', options: people });
  }

  function openAddExpense(category) {
    const repeatableCategories = data.expenseCategories.filter(
      (c) => c.type === 'repeatable' && c.isActive !== 0
    );
    setModal({
      kind: 'expense',
      mode: 'create',
      options: repeatableCategories,
      initial: category && category.isActive !== 0 ? { optionId: category.id } : undefined,
    });
  }

  function openEditIncome(tx) {
    setModal({
      kind: 'income',
      mode: 'edit',
      options: people,
      initial: { id: tx.id, optionId: tx.personId, amountMinor: tx.amountMinor, description: tx.description, date: tx.date },
    });
  }

  function openEditExpense(tx, category) {
    const repeatableCategories = data.expenseCategories.filter((c) => c.type === 'repeatable');
    setModal({
      kind: 'expense',
      mode: 'edit',
      options: repeatableCategories,
      initial: {
        id: tx.id,
        optionId: category.id,
        amountMinor: tx.amountMinor,
        description: tx.description,
        date: tx.date,
      },
    });
  }

  async function handleModalSubmit({ optionId, amountMinor, description, date }) {
    if (modal.kind === 'income') {
      const payload = { personId: optionId, amountMinor, description, date };
      if (modal.mode === 'edit') {
        await window.tauriAPI.income.update(modal.initial.id, payload);
        showToast('Income updated.');
      } else {
        await window.tauriAPI.income.create(payload);
        showToast('Income added.');
      }
    } else {
      const payload = { categoryId: optionId, amountMinor, description, date };
      if (modal.mode === 'edit') {
        await window.tauriAPI.expenses.update(modal.initial.id, payload);
        showToast('Expense updated.');
      } else {
        await window.tauriAPI.expenses.create(payload);
        showToast('Expense added.');
      }
    }
    setModal(null);
    notifyDataChanged();
  }

  async function handleSetFixed(category, amountMinor) {
    await window.tauriAPI.expenses.setFixedForMonth({ categoryId: category.id, amountMinor, month });
    notifyDataChanged();
    showToast(`${category.name} updated.`);
  }

  async function handleConfirmDelete() {
    const { type, tx } = confirmTarget;
    if (type === 'income') {
      await window.tauriAPI.income.delete(tx.id);
    } else {
      await window.tauriAPI.expenses.delete(tx.id);
    }
    setConfirmTarget(null);
    notifyDataChanged();
    showToast('Transaction deleted.');
  }

  if (loading || !data) {
    return <div className="p-6 text-xs text-ink-muted sm:p-8 sm:text-sm">Loading…</div>;
  }

  const netTone = data.netMinor < 0 ? 'negative' : 'positive';

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-base font-regular sm:text-lg lg:text-xl">Monthly Dashboard</h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
            Shows your budget and financial activity for the current month, including income, expenses, savings, and remaining budget.
          </p>
        </div>
        <div className="flex shrink-0 items-center justify-between gap-2.5 sm:justify-end sm:gap-3">
          <MonthSelector month={month} onChange={setMonth} />
          <ExportMenu month={month} />
        </div>
      </div>

      {/* Summary cards */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-4">
        <SummaryCard label="Gross" minor={data.grossMinor} tone="neutral" />
        <SummaryCard label="Net" minor={data.netMinor} tone={netTone} />
      </div>

      {/* Extra Budget alerts */}
      {data.extraBudget.shortfallMinor > 0 && (
        <div className="mt-4 rounded-lg border border-rust bg-rust-soft px-3.5 py-2.5 text-xs leading-relaxed text-rust sm:px-4 sm:py-3 sm:text-sm">
          Extra Budget could not cover this month's shortfall of{' '}
          <span className="tabular font-regular">
            {displayMoney(data.extraBudget.shortfallMinor)}
          </span>
          . Extra Budget is at {currencySymbol}0.
        </div>
      )}
      {data.extraBudget.usedMinor > 0 && (
        <div className="mt-4 rounded-lg border border-denim bg-denim-soft px-3.5 py-2.5 text-xs leading-relaxed text-denim sm:px-4 sm:py-3 sm:text-sm">
          Extra Budget used this month:{' '}
          <span className="tabular font-regular">
            {displayMoney(data.extraBudget.usedMinor)}
          </span>
        </div>
      )}

      {/* Expenses and Income grid */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 lg:grid-cols-5 lg:gap-5">
        <section className="col-span-1 min-w-0 rounded-lg border border-line bg-paper/80 p-4 sm:p-5 lg:col-span-2">
          <h2 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Expenses
          </h2>
          <ExpenseSection
            categories={data.expenseCategories}
            onSetFixed={handleSetFixed}
            onEditTransaction={openEditExpense}
            onDeleteTransaction={(tx) => setConfirmTarget({ type: 'expense', tx })}
            onAddForCategory={openAddExpense}
          />
        </section>

        <section className="col-span-1 min-w-0 rounded-lg border border-line bg-paper/80 p-4 sm:p-5 lg:col-span-3">
          <h2 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Income
          </h2>
          <IncomeSection
            income={data.income}
            onAdd={openAddIncome}
            onEdit={openEditIncome}
            onDelete={(tx) => setConfirmTarget({ type: 'income', tx })}
          />
        </section>
      </div>

      {/* Floating Add Button */}
      <div className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] right-4 z-30 md:bottom-6 md:right-6">
        <AddTransactionButton onAddIncome={openAddIncome} onAddExpense={() => openAddExpense()} />
      </div>

      {/* Modals and confirm dialog */}
      {modal && (
        <TransactionModal
          kind={modal.kind}
          mode={modal.mode}
          initial={modal.initial}
          options={modal.options}
          onCancel={() => setModal(null)}
          onSubmit={handleModalSubmit}
        />
      )}

      {confirmTarget && (
        <ConfirmDialog
          title="Delete this transaction?"
          description={`${confirmTarget.tx.description || 'This entry'} — ${displayMoney(
            confirmTarget.tx.amountMinor
          )}`}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={handleConfirmDelete}
        />
      )}
    </div>
  );
}