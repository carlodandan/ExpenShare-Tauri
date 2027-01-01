export function isTouchOnlyDevice() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(hover: none) and (pointer: coarse)').matches;
}

export function isEditableElement(target) {
  if (!target || !(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function hasOpenModal() {
  if (typeof document === 'undefined') return false;
  return Boolean(document.querySelector('[role="dialog"][aria-modal="true"]'));
}

/**
 * Returns true when a global single-key shortcut should be ignored:
 * - touch-only mobile/tablet devices (Android/iOS without fine hover pointer)
 * - modifier keys held (Ctrl/Cmd/Alt)
 * - active IME composition (Gboard / CJK / dead keys)
 * - focus inside an editable form field
 * - any modal dialog currently open
 */
export function shouldIgnoreShortcut(e) {
  if (isTouchOnlyDevice()) return true;
  if (e.metaKey || e.ctrlKey || e.altKey) return true;
  if (e.isComposing || e.keyCode === 229) return true;
  if (isEditableElement(e.target)) return true;
  if (hasOpenModal()) return true;
  return false;
}
