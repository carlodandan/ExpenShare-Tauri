import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Gauge,
  Wallet,
  Target,
  Settings,
  ChevronsLeft,
  ChevronsRight,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAppContext } from '../contexts/AppContextCore.jsx';

const NAV_ITEMS = [
  { key: 'monthly', label: 'Monthly Dashboard', icon: LayoutDashboard },
  { key: 'total', label: 'Total Dashboard', icon: Gauge },
  { key: 'extra-budget', label: 'Extra Budget', icon: Wallet },
  { key: 'goals', label: 'Set Goals', icon: Target },
];

export default function Sidebar({ current, onNavigate }) {
  const { privacyMode, togglePrivacyMode } = useAppContext();
  const [version, setVersion] = useState(null);
  const [isMinimized, setIsMinimized] = useState(false);

  useEffect(() => {
    async function loadInfo() {
      const info = await window.tauriAPI.settings.getVersion();
      setVersion(info.app);
    }
    loadInfo();
  }, []);

  return (
    <>
      <header className="flex w-full shrink-0 items-center justify-between border-b border-line bg-paper/85 backdrop-blur-md px-4 pt-[max(0.65rem,env(safe-area-inset-top,0px))] pb-2.5 md:hidden">
        <p className="font-sunflower text-xs font-regular uppercase tracking-[0.16em] text-ink-muted">
          ExpenShare
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={togglePrivacyMode}
            aria-pressed={privacyMode}
            aria-label={privacyMode ? 'Show amounts' : 'Hide amounts'}
            title={privacyMode ? 'Show amounts' : 'Hide amounts'}
            className="flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink active:opacity-75"
          >
            {privacyMode ? (
              <EyeOff size={16} strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Eye size={16} strokeWidth={1.75} aria-hidden="true" />
            )}
          </button>
          {version && (
            <span className="shrink-0 font-mono text-[11px] text-ink-muted/75 tabular">
              v{version}
            </span>
          )}
        </div>
      </header>

      <aside
        className={`
          hidden shrink-0 flex-col justify-between border-r border-line bg-paper/85 backdrop-blur-md transition-all duration-300 ease-in-out md:flex
          ${isMinimized ? 'w-16' : 'w-56'}
        `}
      >
        <div>
          <div className="flex items-center px-3.5 pb-4 pt-5">
            {!isMinimized && (
              <p className="flex-1 font-sunflower text-[13px] uppercase tracking-[0.16em] text-ink-muted">
                ExpenShare
              </p>
            )}
            <button
              type="button"
              onClick={() => setIsMinimized(!isMinimized)}
              className={`
                flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-paper hover:text-ink
                ${isMinimized ? 'mx-auto' : 'ml-1'}
              `}
              aria-label={isMinimized ? 'Expand sidebar' : 'Minimize sidebar'}
            >
              {isMinimized ? (
                <ChevronsRight size={16} strokeWidth={2} aria-hidden="true" />
              ) : (
                <ChevronsLeft size={16} strokeWidth={2} aria-hidden="true" />
              )}
            </button>
          </div>

          <nav aria-label="Primary Navigation" className="flex flex-col gap-1 px-2.5">
            {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
              const active = current === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => onNavigate(key)}
                  aria-current={active ? 'page' : undefined}
                  className={[
                    'flex min-h-9 items-center gap-3 rounded-md px-3 py-2 text-left text-[13px] transition-colors',
                    active
                      ? 'bg-moss-soft text-moss font-medium'
                      : 'text-ink-muted hover:bg-paper hover:text-ink',
                    isMinimized ? 'justify-center px-0' : '',
                  ].join(' ')}
                  title={isMinimized ? label : undefined}
                >
                  <Icon
                    size={isMinimized ? 19 : 17}
                    className="shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  {!isMinimized && <span className="truncate">{label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-1 border-t border-line px-2.5 py-3">
          <button
            type="button"
            onClick={togglePrivacyMode}
            aria-pressed={privacyMode}
            aria-label={privacyMode ? 'Show amounts (P)' : 'Hide amounts (P)'}
            className={[
              'flex min-h-9 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[13px] transition-colors',
              privacyMode
                ? 'bg-denim-soft text-denim font-medium'
                : 'text-ink-muted hover:bg-paper hover:text-ink',
              isMinimized ? 'justify-center px-0' : '',
            ].join(' ')}
            title={privacyMode ? 'Show amounts (P)' : 'Hide amounts (P)'}
          >
            {privacyMode ? (
              <EyeOff
                size={isMinimized ? 19 : 17}
                className="shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : (
              <Eye
                size={isMinimized ? 19 : 17}
                className="shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            )}
            {!isMinimized && (
              <span className="truncate">{privacyMode ? 'Amounts Hidden' : 'Privacy Mask'}</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-current={current === 'settings' ? 'page' : undefined}
            className={[
              'flex min-h-9 w-full items-center gap-3 rounded-md px-3 py-2 text-left text-[13px] transition-colors',
              current === 'settings'
                ? 'bg-moss-soft text-moss font-medium'
                : 'text-ink-muted hover:bg-paper hover:text-ink',
              isMinimized ? 'justify-center px-0' : '',
            ].join(' ')}
            title={isMinimized ? 'Settings' : undefined}
          >
            <Settings
              size={isMinimized ? 19 : 17}
              className="shrink-0"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            {!isMinimized && <span className="truncate">Settings</span>}
          </button>
          {!isMinimized && version && (
            <div className="mt-2.5 text-center text-xs text-ink-muted/65 tabular">
              v{version}
            </div>
          )}
        </div>
      </aside>

      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 flex min-h-14 items-stretch justify-around border-t border-line bg-paper/90 backdrop-blur-md px-1 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom,0px))] md:hidden"
      >
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = current === key;
          const shortLabel = label === 'Extra Budget' ? 'Extra' : label === 'Set Goals' ? 'Goals' : label.replace(' Dashboard', '');
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 transition-colors ${
                active ? 'text-moss font-medium' : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Icon size={18} strokeWidth={active ? 2.1 : 1.75} aria-hidden="true" />
              <span className="max-w-full truncate text-[11px] leading-tight">{shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          aria-current={current === 'settings' ? 'page' : undefined}
          className={`flex min-h-[44px] min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md px-1 py-1 transition-colors ${
            current === 'settings' ? 'text-moss font-medium' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <Settings size={18} strokeWidth={current === 'settings' ? 2.1 : 1.75} aria-hidden="true" />
          <span className="max-w-full truncate text-[11px] leading-tight">Settings</span>
        </button>
      </nav>
    </>
  );
}