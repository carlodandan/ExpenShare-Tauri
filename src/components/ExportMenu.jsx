import React, { useEffect, useRef, useState } from 'react';
import { useAppContext } from '../contexts/AppContextCore.jsx';

export default function ExportMenu({ month }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { showToast } = useAppContext();

  useEffect(() => {
    function onClickOutside(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  async function handleExport(format) {
    setOpen(false);
    try {
      const result = await window.tauriAPI.reports.export(month, format);
      if (!result.canceled) showToast(`Report saved as ${format.toUpperCase()}.`);
    } catch (err) {
      showToast(err?.message || 'Export failed.', 'error');
    }
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-9 items-center rounded-md border border-line bg-paper/70 px-3 text-xs font-medium text-ink transition-colors hover:bg-paper active:opacity-75 sm:h-8 sm:text-sm"
      >
        Export
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1.5 w-36 overflow-hidden rounded-md border border-line bg-surface shadow-md backdrop-blur-md"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleExport('pdf')}
            className="block w-full px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-paper active:bg-moss-soft sm:py-2 sm:text-sm"
          >
            Export PDF
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => handleExport('csv')}
            className="block w-full border-t border-line px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-paper active:bg-moss-soft sm:py-2 sm:text-sm"
          >
            Export CSV
          </button>
        </div>
      )}
    </div>
  );
}
