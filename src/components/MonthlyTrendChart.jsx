import { useMemo, useState } from 'react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import { monthLabel } from '../utils/format.js';

function shortMonth(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
}

export default function MonthlyTrendChart({ months = [] }) {
  const { displayMoney } = useAppContext();
  const [windowSize, setWindowSize] = useState(6);
  const [activeMonth, setActiveMonth] = useState(null);

  const visible = useMemo(() => {
    const sorted = [...months].sort((a, b) => a.month.localeCompare(b.month));
    return sorted.slice(-windowSize);
  }, [months, windowSize]);

  if (visible.length === 0) {
    return (
      <p className="py-6 text-center text-xs text-ink-muted sm:text-sm">
        No monthly trend data yet.
      </p>
    );
  }

  const maxMinor = Math.max(
    1,
    ...visible.flatMap((m) => [m.grossMinor || 0, m.expensesMinor || 0])
  );

  const selected =
    visible.find((m) => m.month === activeMonth) || visible[visible.length - 1];

  const chartWidth = 560;
  const chartHeight = 160;
  const padTop = 12;
  const padBottom = 26;
  const padX = 12;
  const plotHeight = chartHeight - padTop - padBottom;
  const groupWidth = (chartWidth - padX * 2) / visible.length;
  const barWidth = Math.min(20, Math.max(7, groupWidth * 0.28));
  const barGap = Math.max(2, barWidth * 0.22);

  return (
    <div>
      {/* Top bar: legend + 6M/12M switch */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-[11px] text-ink-muted sm:text-xs">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-moss" aria-hidden="true" />
            Income
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-xs bg-rust" aria-hidden="true" />
            Expenses
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-md border border-line bg-paper p-0.5 text-[11px]">
          {[6, 12].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setWindowSize(n)}
              aria-pressed={windowSize === n}
              className={`rounded px-2 py-0.5 transition-colors ${
                windowSize === n
                  ? 'bg-moss-soft font-medium text-moss'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {n}M
            </button>
          ))}
        </div>
      </div>

      {/* Pure SVG Chart */}
      <svg
        viewBox={`0 0 ${chartWidth} ${chartHeight}`}
        className="h-40 w-full select-none sm:h-44"
        role="img"
        aria-label="Monthly income versus expenses trend chart"
      >
        {[0, 0.5, 1].map((t) => {
          const y = padTop + plotHeight * (1 - t);
          return (
            <line
              key={t}
              x1={padX}
              x2={chartWidth - padX}
              y1={y}
              y2={y}
              stroke="var(--color-line)"
              strokeDasharray={t === 0 ? undefined : '3 3'}
              strokeWidth={1}
            />
          );
        })}

        {visible.map((m, i) => {
          const cx = padX + groupWidth * i + groupWidth / 2;
          const incH = Math.max(2, ((m.grossMinor || 0) / maxMinor) * plotHeight);
          const expH = Math.max(2, ((m.expensesMinor || 0) / maxMinor) * plotHeight);
          const isSelected = selected?.month === m.month;

          return (
            <g
              key={m.month}
              className="cursor-pointer"
              onMouseEnter={() => setActiveMonth(m.month)}
              onClick={() => setActiveMonth(m.month)}
            >
              {/* Invisible full-column hit target */}
              <rect
                x={padX + groupWidth * i}
                y={padTop}
                width={groupWidth}
                height={plotHeight + padBottom}
                fill={isSelected ? 'var(--color-line)' : 'transparent'}
                fillOpacity={isSelected ? 0.28 : 0}
                rx={4}
              />
              {/* Income bar */}
              <rect
                x={cx - barWidth - barGap / 2}
                y={padTop + plotHeight - incH}
                width={barWidth}
                height={incH}
                rx={2}
                fill="var(--color-moss)"
                fillOpacity={isSelected ? 1 : 0.78}
              />
              {/* Expense bar */}
              <rect
                x={cx + barGap / 2}
                y={padTop + plotHeight - expH}
                width={barWidth}
                height={expH}
                rx={2}
                fill="var(--color-rust)"
                fillOpacity={isSelected ? 1 : 0.78}
              />
              <text
                x={cx}
                y={chartHeight - 8}
                textAnchor="middle"
                fontSize={10}
                fill={isSelected ? 'var(--color-ink)' : 'var(--color-ink-muted)'}
                fontWeight={isSelected ? 600 : 400}
              >
                {shortMonth(m.month)}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Selected month ledger readout */}
      {selected && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 rounded-md border border-line bg-paper/70 px-3 py-2 text-xs">
          <span className="font-medium text-ink">{monthLabel(selected.month)}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-ink-muted">
              Income:{' '}
              <span className="tabular font-medium text-moss">
                {displayMoney(selected.grossMinor)}
              </span>
            </span>
            <span className="text-ink-muted">
              Expenses:{' '}
              <span className="tabular font-medium text-rust">
                {displayMoney(selected.expensesMinor)}
              </span>
            </span>
            <span className="text-ink-muted">
              Net:{' '}
              <span
                className={`tabular font-medium ${
                  selected.netMinor < 0 ? 'text-rust' : 'text-moss'
                }`}
              >
                {displayMoney(selected.netMinor)}
              </span>
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
