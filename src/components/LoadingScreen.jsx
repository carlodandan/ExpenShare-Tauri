import React, { useEffect } from 'react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import loadingGif from '../assets/expenshare@piggybank.gif';

export default function LoadingScreen({ progress }) {
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        getCurrentWindow().show();
      } catch (e) {
        // Not in Tauri
      }
    }, 50);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-paper px-4">
      <div className="w-full max-w-xs text-center sm:max-w-sm">
        <img
          src={loadingGif}
          alt="Loading…"
          className="mx-auto mb-2 h-44 w-44 object-contain sm:h-60 sm:w-60"
        />
        <h1 className="text-xl font-medium tracking-tight text-ink sm:text-2xl">
          ExpenShare
        </h1>
        <p className="mt-1 text-xs text-ink-muted sm:text-sm">Loading your data…</p>

        <div className="mt-5 h-1 w-full overflow-hidden rounded-full bg-line sm:mt-6">
          <div
            className="h-full rounded-full bg-denim transition-all duration-200 ease-out"
            style={{ width: `${Math.min(progress, 100)}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-ink-muted tabular-nums">
          {Math.round(Math.min(progress, 100))}%
        </p>
      </div>
    </div>
  );
}