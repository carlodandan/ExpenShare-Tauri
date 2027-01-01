import React, { useState, useEffect } from 'react';
import { useAppContext } from '../contexts/AppContextCore.jsx';
import { UpdateCheck } from '../components/UpdateCheck.jsx';
import ClearDatabaseModal from '../components/ClearDatabaseModal.jsx';
import CategoryManager from '../components/CategoryManager.jsx';

const CURRENCIES = [
  { code: 'PHP', symbol: '₱' },
  { code: 'USD', symbol: '$' },
  { code: 'EUR', symbol: '€' },
  { code: 'GBP', symbol: '£' },
];

export default function Settings() {
  const { settings, people, refreshSettings, showToast, notifyDataChanged, theme, setTheme } = useAppContext();
  const [names, setNames] = useState(() =>
    Object.fromEntries((people || []).map((p) => [p.id, p.name]))
  );
  const [newPersonName, setNewPersonName] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [showClearModal, setShowClearModal] = useState(false);
  const [appVersion, setAppVersion] = useState('');

  useEffect(() => {
    if (people) {
      setNames(Object.fromEntries(people.map((p) => [p.id, p.name])));
    }
  }, [people]);

  useEffect(() => {
    window.tauriAPI?.appInfo?.getVersion().then((v) => setAppVersion(v.app)).catch(() => {});
  }, []);

  if (!settings) {
    return <div className="p-8 text-sm text-ink-muted">Loading…</div>;
  }

  async function saveName(id) {
    const name = (names[id] || '').trim();
    if (!name) return;
    await window.tauriAPI.settings.renamePerson(id, name);
    await refreshSettings();
    notifyDataChanged();
    showToast('Name updated.');
  }

  async function handleAddPerson(e) {
    e?.preventDefault();
    const name = newPersonName.trim();
    if (!name) return;
    if ((people || []).length >= 3) {
      showToast('Maximum of 3 people allowed.');
      return;
    }
    try {
      await window.tauriAPI.settings.addPerson(name);
      setNewPersonName('');
      setIsAdding(false);
      await refreshSettings();
      notifyDataChanged();
      showToast(`Added ${name}.`);
    } catch (err) {
      showToast(typeof err === 'string' ? err : 'Failed to add person.');
    }
  }

  async function handleDeletePerson(person) {
    if ((people || []).length <= 1) {
      showToast('Cannot remove the only person.');
      return;
    }
    try {
      await window.tauriAPI.settings.deletePerson(person.id);
      await refreshSettings();
      notifyDataChanged();
      showToast(`Removed ${person.name}.`);
    } catch (err) {
      showToast(typeof err === 'string' ? err : 'Cannot remove person with existing income records.');
    }
  }

  async function handleCurrencyChange(code) {
    const currency = CURRENCIES.find((c) => c.code === code);
    if (!currency) return;
    await window.tauriAPI.settings.set('currency', currency.code);
    await window.tauriAPI.settings.set('currency_symbol', currency.symbol);
    await refreshSettings();
    notifyDataChanged();
    showToast('Currency updated.');
  }

  async function handleBackup() {
    try {
      const result = await window.tauriAPI.backup.export();
      if (!result.canceled) showToast('Backup saved.');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Backup failed.', 'error');
    }
  }

  async function handleRestore() {
    try {
      const result = await window.tauriAPI.backup.restore();
      if (!result.canceled) {
        showToast('Data restored. Reloading…');
        setTimeout(() => window.location.reload(), 800);
      }
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Restore failed.', 'error');
    }
  }

  async function handleBackupAndClear() {
    const backupResult = await window.tauriAPI.backup.export();
    if (backupResult.canceled) {
      showToast('Backup canceled. Database was not cleared.');
      return { canceled: true };
    }
    await window.tauriAPI.backup.clearDatabase();
    showToast('Backup saved and database cleared.');
    return { cleared: true };
  }

  async function handleClearOnly() {
    await window.tauriAPI.backup.clearDatabase();
    showToast('Database cleared.');
    return { cleared: true };
  }

  async function handleClearCompleted() {
    setShowClearModal(false);
    await refreshSettings();
    notifyDataChanged();
  }



  const handleThemeChange = (value) => {
    setTheme(value);
    showToast(`Theme set to ${value === 'system' ? 'auto' : value}`);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-4 sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      <h1 className="text-base font-regular sm:text-lg lg:text-xl">Settings</h1>

      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-muted">
        Manage your app preferences, account details, and other settings to personalize your budgeting experience.
      </p>

      {/* People section */}
      <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
            Household Members (Max 3)
          </h2>
          {!isAdding && (people || []).length < 3 && (
            <button
              type="button"
              onClick={() => setIsAdding(true)}
              className="inline-flex min-h-8 items-center gap-1 px-1.5 text-xs font-medium text-moss hover:underline"
            >
              + Add Person
            </button>
          )}
        </div>
        <div className="space-y-3">
          {(people || []).map((person, idx) => (
            <div key={person.id} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <label className="shrink-0 text-xs text-ink-muted sm:w-24 sm:text-sm" htmlFor={`name-${person.id}`}>
                Person {idx + 1}
              </label>
              <input
                id={`name-${person.id}`}
                type="text"
                value={names[person.id] ?? person.name}
                onChange={(e) => setNames((n) => ({ ...n, [person.id]: e.target.value }))}
                onBlur={() => saveName(person.id)}
                className="min-h-10 flex-1 rounded-md border border-line bg-paper px-3 py-1.5 text-xs sm:min-h-9 sm:text-sm"
              />
              {(people || []).length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeletePerson(person)}
                  className="min-h-8 shrink-0 self-end px-2 py-1 text-xs text-rust hover:underline active:opacity-70 sm:self-center"
                  title="Remove person"
                >
                  Remove
                </button>
              )}
            </div>
          ))}

          {isAdding && (
            <form onSubmit={handleAddPerson} className="flex flex-col gap-2 border-t border-line/60 pt-3 sm:flex-row sm:items-center sm:gap-3">
              <label className="shrink-0 text-xs text-ink-muted sm:w-24 sm:text-sm">
                New Person
              </label>
              <input
                type="text"
                autoFocus
                placeholder="e.g. Spouse, Roommate, Partner"
                value={newPersonName}
                onChange={(e) => setNewPersonName(e.target.value)}
                className="min-h-10 flex-1 rounded-md border border-line bg-paper px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-moss sm:min-h-9 sm:text-sm"
              />
              <div className="flex items-center gap-2 self-end sm:self-center">
                <button
                  type="submit"
                  disabled={!newPersonName.trim()}
                  className="min-h-9 rounded-md bg-moss px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setNewPersonName('');
                  }}
                  className="min-h-9 rounded-md border border-line bg-paper px-3 py-1.5 text-xs text-ink-muted hover:bg-surface"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Expense Categories section */}
      <CategoryManager />

      {/* Currency & Theme side-by-side on desktop */}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-5 sm:grid-cols-2 sm:gap-5">
        <section className="rounded-lg border border-line bg-paper/80 p-4 sm:p-5">
          <h2 className="mb-3 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">Currency</h2>
          <select
            value={settings.currency || 'PHP'}
            onChange={(e) => handleCurrencyChange(e.target.value)}
            className="min-h-10 w-full rounded-md border border-line bg-paper px-3 py-1.5 text-xs sm:min-h-9 sm:w-auto sm:min-w-36 sm:text-sm"
          >
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} {c.code}
              </option>
            ))}
          </select>
        </section>

        <section className="rounded-lg border border-line bg-paper/80 p-4 sm:p-5">
          <h2 className="mb-3 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">Theme</h2>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs sm:text-sm">
              <input
                type="radio"
                name="theme"
                value="light"
                checked={theme === 'light'}
                onChange={() => handleThemeChange('light')}
              />
              Light
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs sm:text-sm">
              <input
                type="radio"
                name="theme"
                value="dark"
                checked={theme === 'dark'}
                onChange={() => handleThemeChange('dark')}
              />
              Dark
            </label>
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-xs sm:text-sm">
              <input
                type="radio"
                name="theme"
                value="system"
                checked={theme === 'system'}
                onChange={() => handleThemeChange('system')}
              />
              Auto (system)
            </label>
          </div>
        </section>
      </div>

      {/* Backup section */}
      <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
        <h2 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          Database Backup &amp; Reset
        </h2>
        <p className="mb-3.5 text-xs leading-relaxed text-ink-muted sm:text-sm">
          All data is stored locally. Back it up to a file, restore from a validated backup (with automatic safety snapshots), or reset the database.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={handleBackup}
            className="min-h-10 flex-1 rounded-md border border-line px-3.5 py-2 text-center text-xs transition-colors hover:bg-paper active:opacity-70 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
          >
            Backup Database
          </button>
          <button
            type="button"
            onClick={handleRestore}
            className="min-h-10 flex-1 rounded-md border border-line px-3.5 py-2 text-center text-xs transition-colors hover:bg-paper active:opacity-70 sm:min-h-9 sm:flex-none sm:py-1.5 sm:text-sm"
          >
            Restore Database
          </button>
          <button
            type="button"
            onClick={() => setShowClearModal(true)}
            className="min-h-10 w-full rounded-md border border-rust/50 px-3.5 py-2 text-center text-xs text-rust transition-colors hover:bg-rust-soft active:opacity-70 sm:ml-auto sm:min-h-9 sm:w-auto sm:py-1.5 sm:text-sm"
          >
            Clear Database
          </button>
        </div>
      </section>

      {/* Keyboard Shortcuts (desktop only) */}
      <section className="desktop-only-shortcuts mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
        <h2 className="mb-2.5 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          Keyboard Shortcuts
        </h2>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs text-ink-muted lg:grid-cols-3">
          <div className="flex items-center justify-between gap-2">
            <span>Switch tabs</span>
            <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">1–5</kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Toggle privacy mask</span>
            <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">P</kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Previous / next month</span>
            <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">[ / ]</kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>New expense (Monthly)</span>
            <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">N</kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>New income (Monthly)</span>
            <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">I</kbd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Close dialog</span>
            <kbd className="rounded border border-line bg-paper px-1.5 py-0.5 font-mono text-[11px] text-ink">Esc</kbd>
          </div>
        </dl>
      </section>

      {/* About & Updates section */}
      <section className="mt-4 rounded-lg border border-line bg-paper/80 p-4 sm:mt-5 sm:p-5">
        <h2 className="mb-3 font-sunflower text-[11px] uppercase tracking-[0.12em] text-ink-muted sm:text-xs">
          About &amp; Updates
        </h2>
        <UpdateCheck appVersion={appVersion} />
      </section>

      {showClearModal && (
        <ClearDatabaseModal
          onClose={() => setShowClearModal(false)}
          onCompleted={handleClearCompleted}
          onBackupAndClear={handleBackupAndClear}
          onClearOnly={handleClearOnly}
        />
      )}
    </div>
  );
}