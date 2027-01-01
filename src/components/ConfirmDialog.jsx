import React, { useEffect } from 'react';

export default function ConfirmDialog({ title, description, message, confirmLabel = 'Delete', onCancel, onConfirm }) {
  const bodyText = description || message;

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !e.isComposing) onCancel();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-3 backdrop-blur-xs sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-sm rounded-xl border border-line bg-surface p-4 shadow-xl backdrop-blur-md sm:p-5"
      >
        <h2 className="text-sm font-regular sm:text-base">{title}</h2>
        {bodyText && <p className="mt-2 text-xs leading-relaxed text-ink-muted sm:text-sm">{bodyText}</p>}
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-10 flex-1 rounded-md border border-line px-3.5 py-2 text-xs transition-colors hover:bg-paper active:opacity-70 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="min-h-10 flex-1 rounded-md bg-rust px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 active:opacity-75 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
