import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import { formatDate } from '../utils/format.js';

export default function TransactionSearch() {
  const { displayMoney, dataVersion } = useAppContext();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDates, setShowDates] = useState(false);
  const [result, setResult] = useState(null);
  const [searching, setSearching] = useState(false);

  const hasActiveFilter = Boolean(query.trim() || kind !== 'all' || startDate || endDate);

  useEffect(() => {
    if (!hasActiveFilter) {
      return undefined;
    }

    let canceled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await window.tauriAPI.dashboard.searchTransactions({
          query: query.trim() || null,
          kind,
          startDate: startDate || null,
          endDate: endDate || null,
          limit: 100,
        });
        if (!canceled) setResult(res);
      } catch (err) {
        console.error('Transaction search failed:', err);
      } finally {
        if (!canceled) setSearching(false);
      }
    }, 200);

    return () => {
      canceled = true;
      clearTimeout(timer);
    };
  }, [query, kind, startDate, endDate, hasActiveFilter, dataVersion]);

  const activeResult = hasActiveFilter ? result : null;

  function resetAll() {
    setQuery('');
    setKind('all');
    setStartDate('');
    setEndDate('');
    setResult(null);
  }

  return (
    <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          Search &amp; Filter Transactions
        </h2>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={resetAll}
            className="text-xs text-denim hover:underline active:opacity-70"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Controls row */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={15}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search description, category, or person…"
            aria-label="Search transactions"
            className="min-h-10 w-full rounded-md border border-line bg-paper py-1.5 pl-9 pr-8 text-xs sm:min-h-9 sm:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search text"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-ink-muted hover:text-ink"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex flex-1 rounded-md border border-line bg-paper p-0.5 text-xs sm:flex-none">
            {[
              { id: 'all', label: 'All' },
              { id: 'income', label: 'Income' },
              { id: 'expense', label: 'Expense' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setKind(opt.id)}
                aria-pressed={kind === opt.id}
                className={`min-h-8 flex-1 rounded px-2.5 py-1 transition-colors sm:min-h-7 sm:flex-none ${
                  kind === opt.id
                    ? 'bg-moss-soft font-medium text-moss'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setShowDates((s) => !s)}
            aria-expanded={showDates}
            aria-label="Toggle date range filters"
            title="Filter by date range"
            className={`flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs transition-colors sm:min-h-9 ${
              showDates || startDate || endDate
                ? 'border-denim bg-denim-soft text-denim'
                : 'border-line bg-paper text-ink-muted hover:text-ink'
            }`}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span className="hidden sm:inline">Dates</span>
          </button>
        </div>
      </div>

      {/* Collapsible date range */}
      {showDates && (
        <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="search-start-date" className="block text-[11px] text-ink-muted">
              From date
            </label>
            <input
              id="search-start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="tabular mt-1 min-h-9 w-full rounded-md border border-line bg-paper px-2.5 py-1 text-xs sm:text-sm"
            />
          </div>
          <div>
            <label htmlFor="search-end-date" className="block text-[11px] text-ink-muted">
              To date
            </label>
            <input
              id="search-end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="tabular mt-1 min-h-9 w-full rounded-md border border-line bg-paper px-2.5 py-1 text-xs sm:text-sm"
            />
          </div>
        </div>
      )}

      {/* Results */}
      {hasActiveFilter && (
        <div className="mt-3.5">
          {searching ? (
            <p className="py-3 text-xs text-ink-muted">Searching…</p>
          ) : !activeResult || activeResult.items.length === 0 ? (
            <p className="py-3 text-xs text-ink-muted sm:text-sm">
              No matching transactions found.
            </p>
          ) : (
            <>
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-md border border-line bg-paper/70 px-3 py-2 text-xs">
                <span className="text-ink-muted">
                  Showing {activeResult.items.length}
                  {activeResult.totalCount > activeResult.items.length ? ` of ${activeResult.totalCount}` : ''}{' '}
                  {activeResult.totalCount === 1 ? 'entry' : 'entries'}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  {activeResult.totalIncomeMinor > 0 && (
                    <span className="text-ink-muted">
                      Income:{' '}
                      <span className="tabular font-medium text-moss">
                        {displayMoney(activeResult.totalIncomeMinor)}
                      </span>
                    </span>
                  )}
                  {activeResult.totalExpenseMinor > 0 && (
                    <span className="text-ink-muted">
                      Expenses:{' '}
                      <span className="tabular font-medium text-rust">
                        {displayMoney(activeResult.totalExpenseMinor)}
                      </span>
                    </span>
                  )}
                </div>
              </div>

              <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line bg-paper/60 px-3">
                {activeResult.items.map((item) => (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between gap-2 py-2 text-xs sm:text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {item.description || item.label}
                      </p>
                      <p className="text-[11px] text-ink-muted sm:text-xs">
                        {item.label} · {formatDate(item.date)}
                      </p>
                    </div>
                    <span
                      className={`tabular shrink-0 font-medium ${
                        item.kind === 'income' ? 'text-moss' : 'text-rust'
                      }`}
                    >
                      {item.kind === 'income' ? '+' : '-'}
                      {displayMoney(item.amountMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
