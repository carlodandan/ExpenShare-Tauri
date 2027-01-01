import React, { useEffect, useState } from 'react';
import { AppProvider } from './hooks/AppContext.jsx';
import { useAppContext } from './contexts/AppContextCore.jsx';
import Sidebar from './components/Sidebar.jsx';
import Toast from './components/Toast.jsx';
import MonthlyDashboard from './pages/MonthlyDashboard.jsx';
import TotalDashboard from './pages/TotalDashboard.jsx';
import ExtraBudget from './pages/ExtraBudget.jsx';
import Goals from './pages/Goals.jsx';
import Settings from './pages/Settings.jsx';
import LoadingScreen from './components/LoadingScreen.jsx';
import { UpdateWatcher } from './components/UpdateWatcher.jsx';
import { shouldIgnoreShortcut } from './utils/shortcuts.js';

const PAGES = {
  monthly: MonthlyDashboard,
  total: TotalDashboard,
  'extra-budget': ExtraBudget,
  goals: Goals,
  settings: Settings,
};

const PAGE_KEYS = ['monthly', 'total', 'extra-budget', 'goals', 'settings'];

function Shell() {
  const [page, setPage] = useState('monthly');
  const { toast, showToast, togglePrivacyMode } = useAppContext();
  const Page = PAGES[page] ?? MonthlyDashboard;

  useEffect(() => {
    function onKeyDown(e) {
      if (shouldIgnoreShortcut(e)) return;

      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < PAGE_KEYS.length && e.key.length === 1) {
        setPage(PAGE_KEYS[idx]);
        return;
      }

      if (e.key === 'p' || e.key === 'P') {
        togglePrivacyMode();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePrivacyMode]);

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-paper/0 text-ink md:flex-row">
      <Sidebar current={page} onNavigate={setPage} />
      <main className="flex-1 overflow-y-auto overscroll-y-contain pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] scroll-pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] md:pb-8 md:scroll-pb-8">
        <Page />
      </main>
      {toast && <Toast toast={toast} />}
      <UpdateWatcher onAvailable={(version) => showToast(`v${version} is available — install it from Settings.`)} />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

function AppContent() {
  const { loading, progress } = useAppContext();

  if (loading) {
    return <LoadingScreen progress={progress} />;
  }

  return <Shell />;
}