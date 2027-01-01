import React from 'react';
import { monthLabel } from '../utils/format.js';

export default function MonthSelector({ month, onChange }) {
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => onChange(shift(month, -1))}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-paper/70 text-base text-ink-muted transition-colors hover:bg-paper hover:text-ink active:opacity-75 sm:h-8 sm:w-8"
      >
        ‹
      </button>
      <span className="min-w-[9.5ch] text-center text-xs font-medium sm:min-w-[11ch] sm:text-sm">
        {monthLabel(month)}
      </span>
      <button
        type="button"
        aria-label="Next month"
        onClick={() => onChange(shift(month, 1))}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line bg-paper/70 text-base text-ink-muted transition-colors hover:bg-paper hover:text-ink active:opacity-75 sm:h-8 sm:w-8"
      >
        ›
      </button>
    </div>
  );
}

function shift(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const total = y * 12 + (m - 1) + delta;
  const newY = Math.floor(total / 12);
  const newM = (total % 12) + 1;
  return `${newY}-${String(newM).padStart(2, '0')}`;
}
