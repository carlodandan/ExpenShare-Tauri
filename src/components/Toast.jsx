import React from 'react';

export default function Toast({ toast }) {
  const tone =
    toast.tone === 'error'
      ? 'border-rust bg-rust-soft text-rust'
      : 'border-moss bg-moss-soft text-moss';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom,0px))] left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-md border px-3.5 py-2 text-center text-xs shadow-md backdrop-blur-md sm:text-sm md:bottom-6 ${tone}`}
    >
      {toast.message}
    </div>
  );
}
