import React, { useEffect, useState } from "react";
import { useUpdater } from "../hooks/useUpdater.js";

export function UpdateCheck({ appVersion }) {
  const { state, check, install } = useUpdater();
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (!confirming) return undefined;
    function onKeyDown(e) {
      if (e.key === "Escape" && !e.isComposing) setConfirming(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [confirming]);

  const busy = state.stage === "checking" || state.stage === "downloading";
  const percentLabel =
    state.percent === null ? null : `${Math.round(state.percent * 100)}%`;

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium sm:text-sm">ExpenShare {appVersion ? `v${appVersion}` : ''}</p>
        <p className="mt-0.5 text-xs text-ink-muted">Offline shared household budget tracker.</p>
        <p className="mt-2 text-xs font-medium text-moss">
          {state.stage === "checking"    && "Checking for updates..."}
          {state.stage === "current"     && "Up to date."}
          {state.stage === "failed"      && `Could not check. ${state.error}`}
          {state.stage === "available"   && `v${state.version} is available.`}
          {state.stage === "downloading" && `Downloading v${state.version}${percentLabel ? ` - ${percentLabel}` : "..."}`}
        </p>

        {state.stage === "downloading" && (
          <progress
            className="mt-2 w-full max-w-[200px]"
            value={state.percent ?? undefined}
            max={1}
            aria-label={`Downloading v${state.version}`}
          />
        )}
      </div>

      <div className="flex w-full flex-col gap-2 sm:w-auto sm:shrink-0">
        {state.stage === "available" && !confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="min-h-10 rounded-md bg-moss px-3.5 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 active:opacity-70 sm:min-h-9 sm:py-1.5 sm:text-sm"
          >
            Install and restart
          </button>
        )}
        {!confirming && (
          <button
            type="button"
            onClick={() => void check(true)}
            disabled={busy}
            className="min-h-10 rounded-md border border-line px-3.5 py-2 text-xs transition-colors hover:bg-paper active:opacity-70 disabled:opacity-50 sm:min-h-9 sm:py-1.5 sm:text-sm"
          >
            {state.stage === "available" ? "Check again" : "Check for Updates"}
          </button>
        )}
      </div>

      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/35 p-3 backdrop-blur-xs sm:p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-sm rounded-xl border border-line bg-surface p-4 shadow-xl backdrop-blur-md sm:p-5"
          >
            <h3 className="mb-2 text-sm font-regular sm:text-base">Install v{state.version}?</h3>
            <p className="mb-4 text-xs leading-relaxed text-ink-muted sm:text-sm">
              The app will close and reopen automatically.
              Finish any unsaved work first.
            </p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => { setConfirming(false); void install(); }}
                className="min-h-10 flex-1 rounded-md bg-moss py-2 text-xs font-medium text-white transition-opacity hover:opacity-90 active:opacity-70 sm:min-h-9 sm:text-sm"
              >
                Install
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="min-h-10 flex-1 rounded-md border border-line bg-paper py-2 text-xs transition-colors hover:bg-surface active:opacity-70 sm:min-h-9 sm:text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
