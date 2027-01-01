import { useState } from 'react';
import { formatDate } from '../utils/format.js';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import EmptyState from './EmptyState.jsx';

export default function IncomeSection({ income, onAdd, onEdit, onDelete }) {
  const { displayMoney, people } = useAppContext();
  const [expanded, setExpanded] = useState({});

  // Build a map: personId -> array of transactions
  const groups = {};
  income.forEach((tx) => {
    if (!groups[tx.personId]) {
      groups[tx.personId] = {
        name: tx.personName,
        items: [],
        total: 0,
      };
    }
    groups[tx.personId].items.push(tx);
    groups[tx.personId].total += tx.amountMinor;
  });

  // Sort people by sort_order
  const sortedPeople = people.slice().sort((a, b) => a.sort_order - b.sort_order);

  // Toggle expansion for a transaction
  const toggleExpand = (id) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // If no income at all, show a single empty state
  if (income.length === 0) {
    return (
      <EmptyState
        message="No income recorded for this month."
        actionLabel="Add Income"
        onAction={onAdd}
      />
    );
  }

  const isSingle = sortedPeople.length === 1;

  return (
    <div>
      <div
        className={`grid grid-cols-1 gap-4 sm:gap-5 ${
          sortedPeople.length === 2
            ? 'sm:grid-cols-2'
            : sortedPeople.length > 2
            ? 'sm:grid-cols-2 xl:grid-cols-3'
            : ''
        }`}
      >
        {sortedPeople.map((person, index) => {
          const group = groups[person.id];
          const items = group ? group.items : [];
          const total = group ? group.total : 0;

          const borderClass =
            !isSingle && sortedPeople.length === 2 && index === 0
              ? 'border-b border-line pb-4 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-5'
              : !isSingle && sortedPeople.length > 2 && index < sortedPeople.length - 1
              ? 'border-b border-line pb-4 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-5'
              : '';

          return (
            <div
              key={person.id}
              className={`min-w-0 ${borderClass}`}
            >
              <div className="flex items-baseline justify-between gap-2 border-b border-line pb-1.5">
                <p className="truncate text-xs font-regular sm:text-sm">{person.name}</p>
                <p className="tabular shrink-0 text-xs font-regular sm:text-sm">
                  {displayMoney(total)}
                </p>
              </div>
              {items.length === 0 ? (
                <p className="py-3 text-xs text-ink-muted sm:text-sm">No income</p>
              ) : (
                <ul className="mt-1 divide-y divide-line">
                  {items.map((tx) => {
                    const isExpanded = !!expanded[tx.id];
                    return (
                      <li
                        key={tx.id}
                        className="group py-2 cursor-pointer"
                        onClick={() => toggleExpand(tx.id)}
                      >
                        {/* Top row: Amount + expand indicator + action buttons */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex min-w-0 items-center gap-2">
                            <span aria-hidden="true" className="shrink-0 text-[11px] text-ink-muted">
                              {isExpanded ? '▾' : '▸'}
                            </span>
                            <span className="tabular truncate text-xs font-regular sm:text-sm">
                              {displayMoney(tx.amountMinor)}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 opacity-100 transition-opacity sm:gap-1.5 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEdit(tx);
                              }}
                              className="min-h-7 px-1.5 py-0.5 text-xs text-denim hover:underline active:opacity-70"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDelete(tx);
                              }}
                              className="min-h-7 px-1.5 py-0.5 text-xs text-rust hover:underline active:opacity-70"
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        {/* Expanded content: description and date */}
                        {isExpanded && (
                          <div className="mt-1 pl-4 text-xs text-ink-muted sm:text-sm">
                            <p className="break-words">{tx.description || 'No description'}</p>
                            <p className="mt-0.5 text-[11px] sm:text-xs">{formatDate(tx.date)}</p>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}