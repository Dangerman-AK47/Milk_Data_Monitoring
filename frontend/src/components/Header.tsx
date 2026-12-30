import {
  Activity,
  Clock,
  Database,
  Droplets,
  LayoutDashboard,
  Moon,
  RefreshCw,
  Settings,
  Sun,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { HealthResponse, RealtimeStatus } from '../types/record';
import type { Theme } from '../hooks/useTheme';

export type AppPage = 'dashboard' | 'farmers';

interface HeaderProps {
  currentPage: AppPage;
  onNavigate: (page: AppPage) => void;
  apiReachable: boolean;
  health: HealthResponse | null;
  realtimeStatus: RealtimeStatus;
  lastReceivedAt: string | null;
  isRefreshing: boolean;
  theme: Theme;
  onRefresh: () => void;
  onToggleTheme: () => void;
  onOpenSettings: () => void;
}

function formatLastReceived(iso: string | null): string {
  if (!iso) return 'No data yet';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function Header({
  currentPage,
  onNavigate,
  apiReachable,
  health,
  realtimeStatus,
  lastReceivedAt,
  isRefreshing,
  theme,
  onRefresh,
  onToggleTheme,
  onOpenSettings,
}: HeaderProps) {
  const dbStatus = health?.services.database.status;
  const dbConnected = dbStatus === 'connected';
  const dbInMemory = dbStatus === 'in-memory';
  const dbLatency = health?.services.database.latencyMs;

  const streamBadge = {
    connected: {
      label: 'Live Stream: Connected',
      dot: 'bg-emerald-500',
      classes:
        'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-300',
      Icon: Wifi,
    },
    reconnecting: {
      label: 'Live Stream: Reconnecting',
      dot: 'bg-amber-500 animate-pulse',
      classes:
        'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-300',
      Icon: Wifi,
    },
    disconnected: {
      label: 'Live Stream: Disconnected',
      dot: 'bg-rose-500',
      classes:
        'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-300',
      Icon: WifiOff,
    },
  }[realtimeStatus];

  const StreamIcon = streamBadge.Icon;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Page Title & Brand (Mobile/Desktop) */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white shadow-sm lg:hidden dark:bg-teal-500 dark:text-slate-950">
            <Droplets className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-slate-50">
              {currentPage === 'farmers' ? 'Farmer Master' : 'Milk Data Monitoring System'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {currentPage === 'farmers'
                ? 'Manage station-wise farmer codes, names, and enable status'
                : 'Real-time Collection Station Telemetry & Quality Ledger'}
            </p>
          </div>
        </div>

        {/* Status indicators & controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          {/* API Status */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs ${
              apiReachable
                ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-teal-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-teal-700 dark:hover:bg-slate-800'
                : 'border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
            title="REST API Connectivity"
          >
            <Activity className={`h-3.5 w-3.5 ${apiReachable ? 'text-teal-600 dark:text-teal-400' : 'text-rose-500'}`} />
            <span>API: {apiReachable ? 'Online' : 'Offline'}</span>
          </div>

          {/* Database Status */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs ${
              dbConnected
                ? 'border-slate-200 bg-slate-50 text-slate-700 hover:border-emerald-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200 dark:hover:border-emerald-700 dark:hover:bg-slate-800'
                : dbInMemory
                  ? 'border-amber-200 bg-amber-50 text-amber-800 hover:border-amber-300 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200'
                  : 'border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
            }`}
            title={
              dbConnected && dbLatency !== undefined
                ? `Database connected (${dbLatency} ms ping)`
                : dbInMemory
                  ? 'Running in temporary in-memory mode (database skipped)'
                  : 'Database connection unavailable'
            }
          >
            <Database
              className={`h-3.5 w-3.5 ${
                dbConnected
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : dbInMemory
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-rose-500'
              }`}
            />
            <span>
              DB: {dbConnected ? 'Connected' : dbInMemory ? 'In-Memory (Dev)' : 'Disconnected'}
            </span>
          </div>

          {/* Realtime SSE Stream Status */}
          <div
            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xs ${streamBadge.classes}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${streamBadge.dot}`} />
            <StreamIcon className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{streamBadge.label}</span>
            <span className="md:hidden">
              {realtimeStatus === 'connected' ? 'Live' : realtimeStatus === 'reconnecting' ? 'Syncing' : 'Offline'}
            </span>
          </div>

          {/* Last Received Timestamp */}
          <div
            className="hidden xl:inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-600 transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-xs dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
            title="Most recent record received timestamp"
          >
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-500 dark:text-slate-400">Last received:</span>
            <span className="font-mono-tabular font-medium text-slate-800 dark:text-slate-100">
              {formatLastReceived(lastReceivedAt)}
            </span>
          </div>

          {/* Divider */}
          <div className="mx-0.5 hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-700" />

          {/* Manual Refresh */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-800 hover:shadow-xs active:translate-y-0 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
            title="Refresh records and health status"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-teal-600 dark:text-teal-400' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-slate-50 hover:text-teal-700 hover:shadow-xs active:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-slate-50 hover:text-teal-700 hover:shadow-xs active:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
            title="System settings & preferences"
            aria-label="Open settings"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Tablet / Mobile direct 1-click tab switcher */}
      <nav
        aria-label="Mobile navigation"
        className="grid grid-cols-2 gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2 lg:hidden dark:border-slate-800 dark:bg-slate-900/80"
      >
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
            currentPage === 'dashboard'
              ? 'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <LayoutDashboard className="h-4 w-4" />
          <span>Dashboard</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('farmers')}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all duration-150 ${
            currentPage === 'farmers'
              ? 'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-slate-950'
              : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
          }`}
        >
          <Users className="h-4 w-4" />
          <span>Farmer Master</span>
        </button>
      </nav>
    </header>
  );
}
