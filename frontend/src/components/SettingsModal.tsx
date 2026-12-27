import { X } from 'lucide-react';
import type { HealthResponse, RealtimeStatus, TableDensity } from '../types/record';
import type { Theme } from '../hooks/useTheme';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  density: TableDensity;
  onChangeDensity: (density: TableDensity) => void;
  realtimeEnabled: boolean;
  onToggleRealtime: (enabled: boolean) => void;
  realtimeStatus: RealtimeStatus;
  health: HealthResponse | null;
}

export function SettingsModal({
  isOpen,
  onClose,
  theme,
  onToggleTheme,
  density,
  onChangeDensity,
  realtimeEnabled,
  onToggleRealtime,
  realtimeStatus,
  health,
}: SettingsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Dashboard Preferences &amp; System Info
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-sm">
          {/* Theme */}
          <div className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Appearance Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between high-contrast light and dark telemetry themes.
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-white hover:shadow-2xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>

          {/* Table Density */}
          <div className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Table Row Density</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Adjust row spacing for dense monitoring or comfortable reading.
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700">
              {(['comfortable', 'compact'] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onChangeDensity(mode)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition ${
                    density === mode
                      ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Real-time SSE toggle */}
          <div className="-mx-2 flex items-center justify-between gap-4 rounded-lg px-2 py-1.5 transition-colors duration-150 hover:bg-slate-50 dark:hover:bg-slate-800/50">
            <div>
              <p className="font-medium text-slate-900 dark:text-slate-100">Real-Time Auto Refresh (SSE)</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Automatically stream new device records as they are saved ({realtimeStatus}).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={realtimeEnabled}
              onClick={() => onToggleRealtime(!realtimeEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-all duration-150 hover:opacity-90 hover:shadow-xs ${
                realtimeEnabled ? 'bg-teal-600 dark:bg-teal-500' : 'bg-slate-300 dark:bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                  realtimeEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* System Telemetry */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs transition-all duration-150 hover:border-slate-300 hover:bg-white hover:shadow-2xs dark:border-slate-800 dark:bg-slate-800/60 dark:hover:border-slate-700 dark:hover:bg-slate-800">
            <p className="mb-2 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Backend Diagnostics
            </p>
            <div className="grid grid-cols-2 gap-2 text-slate-700 dark:text-slate-300">
              <div>Database Status:</div>
              <div className="font-mono-tabular font-medium text-right">
                {health?.services.database.status ?? 'unavailable'}
                {health?.services.database.provider ? ` (${health.services.database.provider})` : ''}
              </div>
              <div>DB Query Latency:</div>
              <div className="font-mono-tabular font-medium text-right">
                {health ? `${health.services.database.latencyMs} ms` : '—'}
              </div>
              <div>Active SSE Listeners:</div>
              <div className="font-mono-tabular font-medium text-right">
                {health?.services.realtime.activeClients ?? '—'}
              </div>
              <div>Ingest Endpoint:</div>
              <div className="font-mono-tabular font-medium text-right">POST /api/v1/records</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
