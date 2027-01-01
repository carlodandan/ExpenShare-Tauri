import React, { useEffect, useState, useCallback } from 'react';
import { Target, Plus, CheckCircle2, ChevronRight } from 'lucide-react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import ProgressCircle from '../components/ProgressCircle.jsx';
import GoalDetailModal from '../components/GoalDetailModal.jsx';
import GoalFormModal from '../components/GoalFormModal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import SummaryCard from '../components/SummaryCard.jsx';

export default function Goals() {
  const { displayMoney, dataVersion, notifyDataChanged, showToast } = useAppContext();
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [formModal, setFormModal] = useState(null); // { mode: 'create' | 'edit', goal?: object }
  const [deleteConfirmGoal, setDeleteConfirmGoal] = useState(null);

  const loadGoals = useCallback(async () => {
    try {
      setLoading(true);
      const list = await window.tauriAPI.goals.list();
      setGoals(list);

      // If a goal is currently opened in detail modal, update its reference
      setSelectedGoal((prev) => (prev ? list.find((g) => g.id === prev.id) || null : null));
    } catch (err) {
      console.error('Failed to load goals:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGoals();
  }, [loadGoals, dataVersion]);

  async function handleCreateOrUpdateGoal(payload) {
    if (formModal?.mode === 'edit' && payload.id) {
      await window.tauriAPI.goals.update(payload.id, {
        name: payload.name,
        targetAmountMinor: payload.targetAmountMinor,
      });
      showToast('Goal updated.');
    } else {
      await window.tauriAPI.goals.create({
        name: payload.name,
        targetAmountMinor: payload.targetAmountMinor,
      });
      showToast('Goal created.');
    }
    notifyDataChanged();
    await loadGoals();
  }

  async function handleDeleteGoal() {
    if (!deleteConfirmGoal) return;
    try {
      await window.tauriAPI.goals.delete(deleteConfirmGoal.id);
      showToast(`Goal "${deleteConfirmGoal.name}" deleted.`);
      setDeleteConfirmGoal(null);
      if (selectedGoal?.id === deleteConfirmGoal.id) {
        setSelectedGoal(null);
      }
      notifyDataChanged();
      await loadGoals();
    } catch (err) {
      showToast(err?.message || 'Failed to delete goal.');
    }
  }

  // Calculate totals
  const totalTargetMinor = goals.reduce((sum, g) => sum + g.targetAmountMinor, 0);
  const totalSavedMinor = goals.reduce((sum, g) => sum + g.currentAmountMinor, 0);
  const overallProgress =
    totalTargetMinor > 0 ? Math.min(100, (totalSavedMinor / totalTargetMinor) * 100) : 0;
  const completedGoalsCount = goals.filter((g) => g.remainingAmountMinor <= 0).length;

  if (loading && goals.length === 0) {
    return <div className="p-6 text-xs text-ink-muted sm:p-8 sm:text-sm">Loading goals…</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-base font-regular sm:text-lg lg:text-xl">
            <Target className="shrink-0 text-moss" size={19} aria-hidden="true" />
            <span>Set Goals</span>
          </h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
            Plan your financial milestones and track contributions through Miscellaneous expenses.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setFormModal({ mode: 'create' })}
          className="flex min-h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-md bg-moss px-3.5 py-2 text-xs font-medium text-white shadow-xs transition-opacity hover:opacity-90 active:opacity-75 sm:min-h-9 sm:w-auto sm:text-sm"
        >
          <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
          <span>New Goal</span>
        </button>
      </div>

      {/* Summary Cards */}
      {goals.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:mt-5 sm:gap-4 lg:grid-cols-4">
          <div className="min-w-0 rounded-lg border border-line bg-paper/80 px-3.5 py-3 sm:px-4 sm:py-3.5 lg:px-5 lg:py-4">
            <p className="font-sunflower text-[11px] uppercase tracking-[0.11em] text-ink-muted sm:text-xs">Total Goals</p>
            <p className="mt-1 text-base leading-tight font-regular text-ink sm:text-xl lg:text-2xl">{goals.length}</p>
            <p className="mt-0.5 text-[11px] text-ink-muted sm:text-xs">{completedGoalsCount} completed</p>
          </div>
          <SummaryCard label="Total Target" minor={totalTargetMinor} tone="neutral" />
          <SummaryCard label="Total Saved" minor={totalSavedMinor} tone="positive" />
          <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-line bg-paper/80 px-3.5 py-3 sm:px-4 sm:py-3.5 lg:px-5 lg:py-4">
            <div className="min-w-0">
              <p className="font-sunflower text-[11px] uppercase tracking-[0.11em] text-ink-muted sm:text-xs">
                Overall Progress
              </p>
              <p className="tabular mt-1 text-base leading-tight font-regular text-moss sm:text-xl lg:text-2xl">
                {overallProgress.toFixed(overallProgress % 1 === 0 ? 0 : 1)}%
              </p>
              <p className="mt-0.5 text-[11px] text-ink-muted sm:text-xs">Across all targets</p>
            </div>
            <div className="hidden shrink-0 sm:block">
              <ProgressCircle
                percent={overallProgress}
                size={46}
                strokeWidth={5}
                color="var(--color-moss)"
              >
                <span className="tabular text-[11px] font-medium text-moss">
                  {overallProgress.toFixed(0)}%
                </span>
              </ProgressCircle>
            </div>
          </div>
        </div>
      )}

      {/* Goals Grid or Empty State */}
      {goals.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-line bg-paper/80 p-6 text-center sm:mt-8 sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-moss-soft text-moss sm:h-14 sm:w-14">
            <Target size={24} strokeWidth={2} aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-sm font-regular sm:text-base">No Goals Set Yet</h3>
          <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-ink-muted sm:text-sm">
            Create goals like "House and Lot", "Car", or "Emergency Fund". Adding funds will record an expense in Miscellaneous for that month.
          </p>
          <button
            type="button"
            onClick={() => setFormModal({ mode: 'create' })}
            className="mt-5 inline-flex min-h-10 items-center gap-1.5 rounded-md bg-moss px-4 py-2 text-xs font-medium text-white shadow-xs transition-opacity hover:opacity-90 sm:min-h-9 sm:text-sm"
          >
            <Plus size={15} strokeWidth={2.5} aria-hidden="true" />
            <span>Create Your First Goal</span>
          </button>
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {goals.map((goal) => {
            const isCompleted = goal.remainingAmountMinor <= 0;
            return (
              <div
                key={goal.id}
                onClick={() => setSelectedGoal(goal)}
                className="group relative flex min-w-0 cursor-pointer flex-col justify-between rounded-xl border border-line bg-paper/80 p-4 transition-all hover:border-moss/40 hover:shadow-md sm:p-5"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-regular transition-colors group-hover:text-moss sm:text-base">
                        {goal.name}
                      </h3>
                      <p className="mt-0.5 font-sunflower text-[11px] text-ink-muted sm:text-xs">
                        Target: <span className="tabular font-medium text-ink">{displayMoney(goal.targetAmountMinor)}</span>
                      </p>
                    </div>

                    {isCompleted ? (
                      <span className="flex shrink-0 items-center gap-1 rounded-full bg-moss-soft px-2 py-0.5 text-[11px] font-medium text-moss">
                        <CheckCircle2 size={12} aria-hidden="true" /> Done
                      </span>
                    ) : (
                      <span className="tabular shrink-0 rounded-md bg-paper px-2 py-0.5 text-[11px] font-regular text-ink-muted">
                        {goal.progressPercent.toFixed(goal.progressPercent % 1 === 0 ? 0 : 1)}%
                      </span>
                    )}
                  </div>

                  {/* Visual Progress & Figures */}
                  <div className="mt-4 flex items-center gap-3.5 sm:gap-4">
                    <ProgressCircle
                      percent={goal.progressPercent}
                      size={68}
                      strokeWidth={6}
                      color={isCompleted ? 'var(--color-moss)' : 'var(--color-denim)'}
                      className="shrink-0"
                    >
                      <span className="tabular text-xs font-bold">
                        {goal.progressPercent.toFixed(0)}%
                      </span>
                    </ProgressCircle>

                    <div className="min-w-0 flex-1 space-y-1.5 text-xs">
                      <div>
                        <p className="font-sunflower text-[11px] uppercase tracking-wider text-ink-muted">Saved</p>
                        <p className="tabular truncate text-xs font-bold text-moss sm:text-sm">
                          {displayMoney(goal.currentAmountMinor)}
                        </p>
                      </div>
                      <div>
                        <p className="font-sunflower text-[11px] uppercase tracking-wider text-ink-muted">Remaining</p>
                        <p className={`tabular truncate font-medium ${isCompleted ? 'text-moss' : 'text-ink-muted'}`}>
                          {isCompleted ? 'Goal Achieved' : displayMoney(goal.remainingAmountMinor)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Action Link */}
                <div className="mt-4 flex items-center justify-between border-t border-line/70 pt-2.5 text-xs font-medium text-denim">
                  <span>View Details &amp; Add Funds</span>
                  <ChevronRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Goal Detail Modal */}
      {selectedGoal && (
        <GoalDetailModal
          goal={selectedGoal}
          disableEscape={Boolean(deleteConfirmGoal)}
          onClose={() => setSelectedGoal(null)}
          onGoalUpdated={() => {
            notifyDataChanged();
            loadGoals();
          }}
          onEditGoal={(g) => {
            setSelectedGoal(null);
            setFormModal({ mode: 'edit', goal: g });
          }}
          onDeleteGoal={(g) => {
            setDeleteConfirmGoal(g);
          }}
        />
      )}

      {/* Goal Form Modal (Create / Edit) */}
      {formModal && (
        <GoalFormModal
          mode={formModal.mode}
          initial={formModal.goal}
          onClose={() => setFormModal(null)}
          onSubmit={handleCreateOrUpdateGoal}
        />
      )}

      {/* Delete Confirmation */}
      {deleteConfirmGoal && (
        <ConfirmDialog
          title="Delete Goal"
          description={`Are you sure you want to delete "${deleteConfirmGoal.name}"? Goal contribution records will be deleted, but past Miscellaneous expense entries in your monthly ledgers will remain.`}
          confirmLabel="Delete"
          onConfirm={handleDeleteGoal}
          onCancel={() => setDeleteConfirmGoal(null)}
        />
      )}
    </div>
  );
}
