import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import { currentMonthKey } from '../utils/format.js';

export default function RangeExportMenu({ months = [] }) {
  const { showToast } = useAppContext();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState('annual'); // 'annual' | 'custom'
  const ref = useRef(null);

  const years = useMemo(() => {
    const currentYear = String(new Date().getFullYear());
    const set = new Set([currentYear]);
    months.forEach((m) => {
      if (m.month?.length >= 4) set.add(m.month.slice(0, 4));
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [months]);

  const [selectedYear, setSelectedYear] = useState(() => String(new Date().getFullYear()));
  const [startMonth, setStartMonth] = useState(() => `${new Date().getFullYear()}-01`);
  const [endMonth, setEndMonth] = useState(() => currentMonthKey());

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    function onKeyDown(e) {
      if (e.key === 'Escape' && !e.isComposing) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  async function handleExport(format) {
    const rangeStart = mode === 'annual' ? `${selectedYear}-01` : startMonth;
    const rangeEnd = mode === 'annual' ? `${selectedYear}-12` : endMonth;
    if (!rangeStart || !rangeEnd) {
      showToast('Please select a valid month range.', 'error');
      return;
    }

    setOpen(false);
    try {
      const res = await window.tauriAPI.reports.exportRange(rangeStart, rangeEnd, format);
      if (!res.canceled) {
        showToast(`Summary report saved as ${format.toUpperCase()}.`);
      }
    } catch (err) {
      showToast(err?.message || 'Export failed.', 'error');
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center rounded-md border border-line bg-paper/70 px-3 text-xs font-medium text-ink transition-colors hover:bg-paper active:opacity-75 sm:h-8 sm:text-sm"
      >
        Export Report
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-1.5 w-64 rounded-lg border border-line bg-surface p-3.5 shadow-xl backdrop-blur-md">
          <div className="flex rounded-md border border-line bg-paper p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setMode('annual')}
              aria-pressed={mode === 'annual'}
              className={`flex-1 rounded py-1 transition-colors ${
                mode === 'annual'
                  ? 'bg-moss-soft font-medium text-moss'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Annual
            </button>
            <button
              type="button"
              onClick={() => setMode('custom')}
              aria-pressed={mode === 'custom'}
              className={`flex-1 rounded py-1 transition-colors ${
                mode === 'custom'
                  ? 'bg-moss-soft font-medium text-moss'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Custom Range
            </button>
          </div>

          {mode === 'annual' ? (
            <div className="mt-3">
              <label htmlFor="export-year" className="block text-[11px] text-ink-muted">
                Year
              </label>
              <select
                id="export-year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
                className="tabular mt-1 min-h-9 w-full rounded-md border border-line bg-paper px-2.5 py-1 text-xs sm:text-sm"
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              <div>
                <label htmlFor="export-start-month" className="block text-[11px] text-ink-muted">
                  Start Month
                </label>
                <input
                  id="export-start-month"
                  type="month"
                  value={startMonth}
                  onChange={(e) => setStartMonth(e.target.value)}
                  className="tabular mt-1 min-h-9 w-full rounded-md border border-line bg-paper px-2.5 py-1 text-xs"
                />
              </div>
              <div>
                <label htmlFor="export-end-month" className="block text-[11px] text-ink-muted">
                  End Month
                </label>
                <input
                  id="export-end-month"
                  type="month"
                  value={endMonth}
                  onChange={(e) => setEndMonth(e.target.value)}
                  className="tabular mt-1 min-h-9 w-full rounded-md border border-line bg-paper px-2.5 py-1 text-xs"
                />
              </div>
            </div>
          )}

          <div className="mt-3.5 flex gap-2">
            <button
              type="button"
              onClick={() => handleExport('pdf')}
              className="min-h-9 flex-1 rounded-md bg-moss px-3 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
            >
              Export PDF
            </button>
            <button
              type="button"
              onClick={() => handleExport('csv')}
              className="min-h-9 flex-1 rounded-md border border-line bg-paper px-3 py-1.5 text-xs font-medium transition-colors hover:bg-surface"
            >
              Export CSV
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
