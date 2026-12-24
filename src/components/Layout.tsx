import React from 'react';
import { Link, NavLink, useLocation, useParams } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  FileSpreadsheet,
  LayoutDashboard,
  Moon,
  Sun,
  TableProperties,
} from 'lucide-react';
import type { ActiveDataMode } from '../types/backtest';
import type { Theme } from '../hooks/useTheme';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';

interface LayoutProps {
  children: React.ReactNode;
  theme: Theme;
  onToggleTheme: () => void;
  latestRunId?: string;
  dataMode: ActiveDataMode;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  theme,
  onToggleTheme,
  latestRunId,
  dataMode,
}) => {
  const location = useLocation();
  const { runId } = useParams();
  const activeRunId = runId || latestRunId;

  const isStatus = location.pathname === '/';
  const isLeaderboard = location.pathname === '/runs';
  const isRunDetail =
    location.pathname.startsWith('/runs/') && !location.pathname.endsWith('/trades');
  const isTrades = location.pathname.endsWith('/trades');

  const pageTitle = isStatus
    ? 'Status Overview'
    : isLeaderboard
      ? 'Experiments Leaderboard'
      : isTrades
        ? 'Trade Explorer'
        : 'Run Detail';

  const latestRunPath = activeRunId ? `/runs/${encodeURIComponent(activeRunId)}` : '/runs';
  const latestTradesPath = activeRunId
    ? `/runs/${encodeURIComponent(activeRunId)}/trades`
    : '/runs';

  const desktopLinkClass = (active: boolean) =>
    `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
      active
        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-400'
        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60'
    }`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row overflow-x-hidden">
      {/* Desktop Sidebar (1440px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:fixed lg:inset-y-0 lg:left-0 bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 z-30">
        <div className="h-14 px-5 flex items-center border-b border-slate-200 dark:border-slate-800">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-base font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap"
          >
            <BarChart3 className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" aria-hidden="true" />
            <span>Backtest Viewer</span>
          </Link>
        </div>

        <nav aria-label="Primary navigation" className="flex-1 p-3 space-y-1">
          <NavLink to="/" end className={() => desktopLinkClass(isStatus)}>
            <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Status</span>
          </NavLink>
          <NavLink to="/runs" end className={() => desktopLinkClass(isLeaderboard)}>
            <TableProperties className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Leaderboard</span>
          </NavLink>
          {activeRunId && (
            <>
              <div className="pt-4 pb-1 px-3 text-xs font-medium text-slate-400 dark:text-slate-500">
                Active Run
              </div>
              <NavLink to={latestRunPath} end className={() => desktopLinkClass(isRunDetail)}>
                <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Run Detail</span>
              </NavLink>
              <NavLink to={latestTradesPath} className={() => desktopLinkClass(isTrades)}>
                <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Trade Explorer</span>
              </NavLink>
            </>
          )}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <span className="flex items-center gap-2">
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
            </span>
            <span className="font-mono text-[11px] text-slate-400 dark:text-slate-500">
              {dataMode === 'live' ? 'API' : 'Static'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-60">
        {/* Compact Sticky Top Header (48px mobile / 56px desktop) */}
        <header className="sticky top-0 z-20 h-12 lg:h-14 px-4 sm:px-6 flex items-center justify-between gap-4 bg-white/90 dark:bg-[#0B1120]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Link
              to="/"
              className="lg:hidden flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
            >
              <BarChart3 className="w-4 h-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>BT Viewer</span>
            </Link>
            <span className="lg:hidden text-slate-300 dark:text-slate-700" aria-hidden="true">
              /
            </span>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-medium text-slate-700 dark:text-slate-200 truncate">
                {pageTitle}
              </span>
              {runId && (
                <>
                  <span className="hidden sm:inline text-slate-400" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline font-mono text-xs text-slate-500 dark:text-slate-400 truncate max-w-[320px]">
                    {runId}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="lg:hidden">
              <PWAInstallButton compact />
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <span className="hidden lg:inline text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {dataMode === 'live' ? 'Read-Only Live API' : 'Read-Only Static Snapshot'}
            </span>
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-20 lg:pb-10 min-w-0">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (56px height; total sticky = 104px / 844px = 12.3% <= 15%) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-14">
          <Link
            to="/"
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
              isStatus
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <LayoutDashboard className="w-5 h-5" aria-hidden="true" />
            <span>Status</span>
          </Link>
          <Link
            to="/runs"
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
              isLeaderboard
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <TableProperties className="w-5 h-5" aria-hidden="true" />
            <span>Runs</span>
          </Link>
          <Link
            to={latestRunPath}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
              isRunDetail
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Activity className="w-5 h-5" aria-hidden="true" />
            <span>Detail</span>
          </Link>
          <Link
            to={latestTradesPath}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[11px] font-medium transition-colors ${
              isTrades
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />
            <span>Trades</span>
          </Link>
        </div>
      </nav>

      <OfflineIndicator />
    </div>
  );
};
