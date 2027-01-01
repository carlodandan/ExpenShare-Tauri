import { useCallback, useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useAppContext } from '../contexts/AppContextCore.jsx';

export default function CategoryManager() {
  const { dataVersion, notifyDataChanged, showToast } = useAppContext();
  const [categories, setCategories] = useState([]);
  const [draftNames, setDraftNames] = useState({});
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState('repeatable');
  const [busyId, setBusyId] = useState(null);

  const loadCategories = useCallback(async () => {
    try {
      const list = await window.tauriAPI.expenses.listAllCategories();
      setCategories(list);
      setDraftNames(Object.fromEntries(list.map((c) => [c.id, c.name])));
    } catch (err) {
      console.error('Failed to load categories:', err);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, dataVersion]);

  const activeCategories = categories.filter((c) => c.isActive === 1);
  const archivedCategories = categories.filter((c) => c.isActive === 0);

  async function handleAdd(e) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    setBusyId('create');
    try {
      await window.tauriAPI.expenses.createCategory({ name: trimmed, type: newType });
      setNewName('');
      setNewType('repeatable');
      setIsAdding(false);
      await loadCategories();
      notifyDataChanged();
      showToast(`Added "${trimmed}".`);
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Failed to add category.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRename(cat) {
    const nextName = (draftNames[cat.id] || '').trim();
    if (!nextName || nextName === cat.name) {
      setDraftNames((prev) => ({ ...prev, [cat.id]: cat.name }));
      return;
    }
    setBusyId(cat.id);
    try {
      await window.tauriAPI.expenses.updateCategory(cat.id, { name: nextName });
      await loadCategories();
      notifyDataChanged();
      showToast('Category renamed.');
    } catch (err) {
      setDraftNames((prev) => ({ ...prev, [cat.id]: cat.name }));
      showToast(typeof err === 'string' ? err : err?.message || 'Failed to rename category.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleType(cat, nextType) {
    if (cat.type === nextType) return;
    setBusyId(cat.id);
    try {
      await window.tauriAPI.expenses.updateCategory(cat.id, { type: nextType });
      await loadCategories();
      notifyDataChanged();
      showToast(`${cat.name} set to ${nextType}.`);
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not change category type.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleArchive(cat, nextActive) {
    setBusyId(cat.id);
    try {
      await window.tauriAPI.expenses.updateCategory(cat.id, { isActive: nextActive });
      await loadCategories();
      notifyDataChanged();
      showToast(nextActive === 0 ? `Archived "${cat.name}".` : `Restored "${cat.name}".`);
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not update category.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMove(index, delta) {
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= activeCategories.length) return;

    const reorderedActive = [...activeCategories];
    const [moved] = reorderedActive.splice(index, 1);
    reorderedActive.splice(targetIndex, 0, moved);

    const orderedIds = [
      ...reorderedActive.map((c) => c.id),
      ...archivedCategories.map((c) => c.id),
    ];

    setBusyId(moved.id);
    try {
      const updated = await window.tauriAPI.expenses.reorderCategories(orderedIds);
      setCategories(updated);
      notifyDataChanged();
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Could not reorder categories.', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <h2 className="font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          Expense Categories
        </h2>
        {!isAdding && (
          <button
            type="button"
            onClick={() => setIsAdding(true)}
            className="inline-flex min-h-8 items-center gap-1 px-1.5 text-xs font-medium text-moss hover:underline"
          >
            + Add Category
          </button>
        )}
      </div>
      <p className="mb-3.5 text-xs leading-relaxed text-ink-muted">
        Add, rename, reorder, switch between fixed monthly bills and itemized repeatable entries, or archive unused categories without losing past history.
      </p>

      {/* Active categories */}
      <div className="divide-y divide-line">
        {activeCategories.map((cat, idx) => (
          <div
            key={cat.id}
            className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center sm:gap-3"
          >
            <div className="flex min-w-0 flex-1 items-center gap-2">
              <div className="flex shrink-0 flex-col">
                <button
                  type="button"
                  disabled={idx === 0 || busyId !== null}
                  onClick={() => handleMove(idx, -1)}
                  aria-label={`Move ${cat.name} up`}
                  className="flex h-5 w-6 items-center justify-center rounded text-ink-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-25"
                >
                  <ChevronUp size={13} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={idx === activeCategories.length - 1 || busyId !== null}
                  onClick={() => handleMove(idx, 1)}
                  aria-label={`Move ${cat.name} down`}
                  className="flex h-5 w-6 items-center justify-center rounded text-ink-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-25"
                >
                  <ChevronDown size={13} aria-hidden="true" />
                </button>
              </div>

              <input
                type="text"
                aria-label={`Category name for ${cat.name}`}
                value={draftNames[cat.id] ?? cat.name}
                onChange={(e) =>
                  setDraftNames((prev) => ({ ...prev, [cat.id]: e.target.value }))
                }
                onBlur={() => handleRename(cat)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                disabled={busyId === cat.id}
                className="min-h-9 min-w-0 flex-1 rounded-md border border-line bg-paper px-3 py-1.5 text-xs sm:text-sm"
              />
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 pl-8 sm:justify-end sm:pl-0">
              <div className="flex rounded-md border border-line bg-paper p-0.5 text-[11px]">
                <button
                  type="button"
                  disabled={busyId === cat.id}
                  onClick={() => handleToggleType(cat, 'fixed')}
                  aria-pressed={cat.type === 'fixed'}
                  className={`min-h-7 rounded px-2 py-0.5 transition-colors ${
                    cat.type === 'fixed'
                      ? 'bg-denim-soft font-medium text-denim'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Fixed
                </button>
                <button
                  type="button"
                  disabled={busyId === cat.id}
                  onClick={() => handleToggleType(cat, 'repeatable')}
                  aria-pressed={cat.type === 'repeatable'}
                  className={`min-h-7 rounded px-2 py-0.5 transition-colors ${
                    cat.type === 'repeatable'
                      ? 'bg-moss-soft font-medium text-moss'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Repeatable
                </button>
              </div>

              <button
                type="button"
                disabled={busyId === cat.id}
                onClick={() => handleToggleArchive(cat, 0)}
                className="min-h-8 px-2 py-1 text-xs text-rust hover:underline active:opacity-70 disabled:opacity-40"
              >
                Archive
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Inline Add Category form */}
      {isAdding && (
        <form
          onSubmit={handleAdd}
          className="mt-3 flex flex-col gap-2.5 border-t border-line/70 pt-3 sm:flex-row sm:items-center sm:gap-3"
        >
          <input
            type="text"
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Rent, Transport, Healthcare"
            aria-label="New category name"
            className="min-h-10 flex-1 rounded-md border border-line bg-paper px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-moss sm:min-h-9 sm:text-sm"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div className="flex rounded-md border border-line bg-paper p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setNewType('fixed')}
                aria-pressed={newType === 'fixed'}
                className={`min-h-7 rounded px-2 py-0.5 transition-colors ${
                  newType === 'fixed'
                    ? 'bg-denim-soft font-medium text-denim'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Fixed
              </button>
              <button
                type="button"
                onClick={() => setNewType('repeatable')}
                aria-pressed={newType === 'repeatable'}
                className={`min-h-7 rounded px-2 py-0.5 transition-colors ${
                  newType === 'repeatable'
                    ? 'bg-moss-soft font-medium text-moss'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Repeatable
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!newName.trim() || busyId === 'create'}
                className="min-h-9 rounded-md bg-moss px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                Save
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAdding(false);
                  setNewName('');
                  setNewType('repeatable');
                }}
                className="min-h-9 rounded-md border border-line bg-paper px-3 py-1.5 text-xs text-ink-muted hover:bg-surface"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Archived categories */}
      {archivedCategories.length > 0 && (
        <div className="mt-4 border-t border-line/70 pt-3">
          <p className="mb-2 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted">
            Archived Categories
          </p>
          <ul className="divide-y divide-line/60">
            {archivedCategories.map((cat) => (
              <li
                key={cat.id}
                className="flex items-center justify-between gap-2 py-2 text-xs text-ink-muted sm:text-sm"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="truncate">{cat.name}</span>
                  <span className="shrink-0 rounded bg-paper px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-ink-muted">
                    {cat.type}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busyId === cat.id}
                  onClick={() => handleToggleArchive(cat, 1)}
                  className="min-h-8 shrink-0 px-2 py-1 text-xs font-medium text-moss hover:underline active:opacity-70 disabled:opacity-40"
                >
                  Restore
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
