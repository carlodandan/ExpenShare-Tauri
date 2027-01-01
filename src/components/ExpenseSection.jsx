import { useState } from 'react';
import { formatDate, toMinorUnits } from '../utils/format.js';
import { useAppContext } from '../contexts/AppContextCore.jsx';

export default function ExpenseSection({ categories, onSetFixed, onEditTransaction, onDeleteTransaction, onAddForCategory }) {
  const { displayMoney } = useAppContext();
  const total = categories.reduce((sum, c) => sum + c.totalMinor, 0);

  return (
    <div>
      <div className="divide-y divide-line">
        {categories.map((category) =>
          category.type === 'fixed' ? (
            <FixedRow key={category.id} category={category} onSetFixed={onSetFixed} />
          ) : (
            <RepeatableRow
              key={category.id}
              category={category}
              onEdit={onEditTransaction}
              onDelete={onDeleteTransaction}
              onAdd={() => onAddForCategory(category)}
            />
          )
        )}
      </div>
      <div className="ledger-total-rule mt-2.5 flex items-center justify-between pt-2.5">
        <p className="text-xs font-regular uppercase tracking-wide sm:text-sm">Total</p>
        <p className="tabular text-xs font-regular sm:text-sm">{displayMoney(total)}</p>
      </div>
    </div>
  );
}

function FixedRow({ category, onSetFixed }) {
  const { currencySymbol, privacyMode } = useAppContext();
  const [value, setValue] = useState(String((category.totalMinor || 0) / 100 || ''));
  const [saving, setSaving] = useState(false);

  async function commit() {
    const amountMinor = toMinorUnits(value || '0');
    if (!Number.isFinite(amountMinor) || amountMinor === category.totalMinor) return;
    setSaving(true);
    try {
      await onSetFixed(category, amountMinor);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center justify-between gap-2 py-2.5">
      <label htmlFor={`fixed-${category.id}`} className="min-w-0 truncate text-xs sm:text-sm">
        {category.name}
        {category.isActive === 0 && (
          <span className="ml-1.5 text-[10px] uppercase tracking-wider text-ink-muted">(archived)</span>
        )}
      </label>
      <div className="flex shrink-0 items-center gap-1.5">
        <span className="text-xs text-ink-muted sm:text-sm">{currencySymbol}</span>
        <input
          id={`fixed-${category.id}`}
          type="number"
          inputMode="decimal"
          step="0.01"
          min="0"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          disabled={saving}
          className={`tabular min-h-9 w-24 rounded-md border border-line bg-paper px-2.5 py-1 text-right text-xs transition-[filter] sm:min-h-8 sm:w-28 sm:text-sm ${
            privacyMode ? 'blur-[5px] focus:blur-none' : ''
          }`}
        />
      </div>
    </div>
  );
}

function RepeatableRow({ category, onEdit, onDelete, onAdd }) {
  const { displayMoney } = useAppContext();
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="py-2.5">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          aria-expanded={expanded}
          className="flex min-h-8 min-w-0 items-center gap-2 text-left text-xs sm:text-sm"
        >
          <span aria-hidden="true" className="shrink-0 text-[11px] text-ink-muted">
            {expanded ? '▾' : '▸'}
          </span>
          <span className="truncate">
            {category.name}
            {category.isActive === 0 && (
              <span className="ml-1.5 text-[10px] uppercase tracking-wider text-ink-muted">(archived)</span>
            )}
          </span>
        </button>
        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <span className="tabular text-xs sm:text-sm">{displayMoney(category.totalMinor)}</span>
          {category.isActive !== 0 && (
            <button
              type="button"
              onClick={onAdd}
              className="min-h-8 px-1.5 text-xs font-medium text-moss hover:underline active:opacity-70"
            >
              + Add
            </button>
          )}
        </div>
      </div>

      {expanded && (
        <div className="mt-1.5 pl-4 sm:pl-5">
          {category.transactions.length === 0 ? (
            <p className="py-2 text-xs text-ink-muted">No entries yet this month.</p>
          ) : (
            <ul className="divide-y divide-line">
              {category.transactions.map((tx) => (
                <li key={tx.id} className="group flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs sm:text-sm">{tx.description || category.name}</p>
                    <p className="text-[11px] text-ink-muted sm:text-xs">{formatDate(tx.date)}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                    <span className="tabular text-xs sm:text-sm">{displayMoney(tx.amountMinor)}</span>
                    <div className="flex items-center gap-1 opacity-100 transition-opacity sm:gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                      <button
                        type="button"
                        onClick={() => onEdit(tx, category)}
                        className="min-h-7 px-1.5 py-0.5 text-xs text-denim hover:underline active:opacity-70"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(tx)}
                        className="min-h-7 px-1.5 py-0.5 text-xs text-rust hover:underline active:opacity-70"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
