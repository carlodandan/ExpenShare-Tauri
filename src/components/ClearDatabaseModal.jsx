import { useEffect, useState } from 'react';

export default function ClearDatabaseModal({ onClose, onCompleted, onBackupAndClear, onClearOnly }) {
  const [step, setStep] = useState(1);
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !e.isComposing && !busy) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, busy]);

  function handleStep1Submit(e) {
    e.preventDefault();
    if (confirmText.trim() !== 'YES') return;
    setError('');
    setConfirmText('');
    setStep(2);
  }

  function handleStep2Submit(e) {
    e.preventDefault();
    if (confirmText.trim() !== 'YES') return;
    setError('');
    setConfirmText('');
    setStep(3);
  }

  async function handleFinalChoice(shouldBackup) {
    setBusy(true);
    setError('');
    try {
      const outcome = shouldBackup ? await onBackupAndClear() : await onClearOnly();
      if (outcome?.cleared) {
        onCompleted();
      } else if (outcome?.canceled) {
        setBusy(false);
        onClose();
      } else {
        setBusy(false);
      }
    } catch (err) {
      setError(typeof err === 'string' ? err : err?.message || 'Failed to clear database.');
      setBusy(false);
    }
  }

  const isTypedYes = confirmText.trim() === 'YES';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-3 backdrop-blur-xs sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="clear-db-title"
        className="w-full max-w-sm rounded-xl border border-line bg-surface p-4 shadow-xl backdrop-blur-md sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="clear-db-title" className="text-sm font-regular text-rust sm:text-base">
            Clear Database
          </h2>
          <span className="text-[11px] text-ink-muted">Step {step} of 3</span>
        </div>

        {step === 1 && (
          <form onSubmit={handleStep1Submit} className="mt-3.5">
            <p className="text-xs leading-relaxed text-ink sm:text-sm">
              Deleting it is not reversible? Type YES.
            </p>
            <input
              key="step-1-input"
              type="text"
              autoFocus
              autoComplete="off"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type YES"
              aria-label="Type YES to confirm"
              className="mt-3 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs sm:min-h-9 sm:text-sm"
            />
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 flex-1 rounded-md border border-line px-3.5 py-2 text-xs transition-colors hover:bg-paper sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isTypedYes}
                className="min-h-10 flex-1 rounded-md bg-rust px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
              >
                Continue
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleStep2Submit} className="mt-3.5">
            <p className="text-xs leading-relaxed text-ink sm:text-sm">
              Are you sure?
            </p>
            <p className="mt-1 text-xs text-ink-muted">Type YES to continue.</p>
            <input
              key="step-2-input"
              type="text"
              autoFocus
              autoComplete="off"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Type YES"
              aria-label="Type YES to confirm you are sure"
              className="mt-3 min-h-10 w-full rounded-md border border-line bg-paper px-3 py-2 text-xs sm:min-h-9 sm:text-sm"
            />
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="min-h-10 flex-1 rounded-md border border-line px-3.5 py-2 text-xs transition-colors hover:bg-paper sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isTypedYes}
                className="min-h-10 flex-1 rounded-md bg-rust px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
              >
                Continue
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div className="mt-3.5">
            <p className="text-xs leading-relaxed text-ink sm:text-sm">
              Want to backup first?
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Choosing YES lets you save a backup file before clearing all data.
            </p>

            {error && <p className="mt-3 text-xs font-medium text-rust">{error}</p>}

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleFinalChoice(true)}
                className="min-h-10 flex-1 rounded-md bg-moss px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-9 sm:py-1.5 sm:text-sm"
              >
                {busy ? 'Working…' : 'YES'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleFinalChoice(false)}
                className="min-h-10 flex-1 rounded-md bg-rust px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-50 sm:min-h-9 sm:py-1.5 sm:text-sm"
              >
                {busy ? 'Working…' : 'NO'}
              </button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="mt-2.5 min-h-9 w-full rounded-md border border-line px-3.5 py-1.5 text-xs text-ink-muted transition-colors hover:bg-paper hover:text-ink disabled:opacity-50"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
