import { ChevronLeft, ChevronRight, Droplets, LayoutDashboard, Users } from 'lucide-react';
import type { AppPage } from './Header';

interface SidebarProps {
  currentPage: AppPage;
  collapsed: boolean;
  onNavigate: (page: AppPage) => void;
  onToggleCollapse: () => void;
}

const NAV_ITEMS: Array<{
  id: AppPage;
  label: string;
  description: string;
  Icon: typeof LayoutDashboard;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    description: 'Live Milk Records',
    Icon: LayoutDashboard,
  },
  {
    id: 'farmers',
    label: 'Farmer Master',
    description: 'Manage Farmers',
    Icon: Users,
  },
];

export function Sidebar({
  currentPage,
  collapsed,
  onNavigate,
  onToggleCollapse,
}: SidebarProps) {
  return (
    <aside
      aria-label="Primary sidebar navigation"
      className={`hidden lg:flex shrink-0 flex-col border-r border-slate-800 bg-slate-900 text-slate-100 transition-all duration-200 ${
        collapsed ? 'w-[72px]' : 'w-60'
      }`}
    >
      {/* Top Brand & Collapse Toggle */}
      {collapsed ? (
        <div className="flex flex-col items-center gap-2.5 border-b border-slate-800 px-2 py-3.5">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="group flex h-10 w-10 items-center justify-center rounded-xl bg-teal-500 text-slate-950 shadow-sm transition-transform duration-200 hover:scale-105"
            title="Milk Data Monitoring System"
          >
            <Droplets className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex h-7 w-10 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/80 text-slate-300 transition-all duration-150 hover:border-teal-500/60 hover:bg-slate-800 hover:text-white"
            title="Expand sidebar"
            aria-label="Expand sidebar"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-3.5">
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="group flex items-center gap-2.5 overflow-hidden text-left transition-opacity hover:opacity-95"
            title="Milk Data Monitoring System"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-500 text-slate-950 shadow-sm transition-transform duration-200 group-hover:scale-105">
              <Droplets className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-white">
                Milk Portal
              </p>
              <p className="truncate text-[11px] text-slate-400">
                Monitoring &amp; Master
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            className="rounded-lg p-1.5 text-slate-400 transition-all duration-150 hover:bg-slate-800 hover:text-white"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <div className={`flex-1 ${collapsed ? 'flex flex-col items-center gap-2.5 px-2 py-4' : 'space-y-1.5 p-3'}`}>
        {!collapsed && (
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
            Menu
          </p>
        )}

        {NAV_ITEMS.map(({ id, label, description, Icon }) => {
          const isActive = currentPage === id;

          if (collapsed) {
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                title={label}
                aria-label={label}
                className={`group flex h-11 w-11 items-center justify-center rounded-xl transition-all duration-150 ${
                  isActive
                    ? 'bg-teal-500 text-slate-950 shadow-sm ring-2 ring-teal-400/35'
                    : 'bg-slate-800/70 text-slate-300 hover:scale-105 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" />
              </button>
            );
          }

          return (
            <button
              key={id}
              type="button"
              onClick={() => onNavigate(id)}
              className={`group relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-all duration-150 ${
                isActive
                  ? 'bg-teal-500/15 text-teal-300 shadow-xs ring-1 ring-teal-500/30'
                  : 'text-slate-300 hover:translate-x-0.5 hover:bg-slate-800/90 hover:text-white'
              }`}
            >
              {isActive && (
                <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-teal-400" />
              )}
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-150 group-hover:scale-105 ${
                  isActive
                    ? 'bg-teal-500 text-slate-950'
                    : 'bg-slate-800 text-slate-300 group-hover:bg-slate-700 group-hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{label}</p>
                <p
                  className={`truncate text-[11px] ${
                    isActive ? 'text-teal-200/80' : 'text-slate-400 group-hover:text-slate-300'
                  }`}
                >
                  {description}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom quick hint */}
      {!collapsed && (
        <div className="border-t border-slate-800 p-3">
          <div className="rounded-lg bg-slate-800/60 px-3 py-2 text-[11px] text-slate-400 transition-colors hover:bg-slate-800">
            Click <span className="font-semibold text-slate-200">Dashboard</span> or{' '}
            <span className="font-semibold text-slate-200">Farmer Master</span> to switch views anytime.
          </div>
        </div>
      )}
    </aside>
  );
}
