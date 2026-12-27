import { Database, Moon, Radio, Sun } from 'lucide-react';
import type { RecordsSummary } from '../types/record';

interface SummaryCardsProps {
  summary: RecordsSummary;
  isFiltered: boolean;
  isLoading: boolean;
}

export function SummaryCards({ summary, isFiltered, isLoading }: SummaryCardsProps) {
  const cards = [
    {
      label: 'Total Records',
      value: summary.totalRecords,
      subtitle: isFiltered ? 'Matching active filters' : 'All stored telemetry logs',
      icon: Database,
      accent: 'border-l-teal-600 dark:border-l-teal-400',
      iconBg: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
    },
    {
      label: 'Morning Shift Records (M)',
      value: summary.morningRecords,
      subtitle: 'SHIFT = M',
      icon: Sun,
      accent: 'border-l-amber-500 dark:border-l-amber-400',
      iconBg: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    },
    {
      label: 'Evening Shift Records (E)',
      value: summary.eveningRecords,
      subtitle: 'SHIFT = E',
      icon: Moon,
      accent: 'border-l-indigo-500 dark:border-l-indigo-400',
      iconBg: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    },
    {
      label: 'Total Active Stations',
      value: summary.activeStations,
      subtitle: isFiltered ? 'Distinct stations in view' : 'Distinct reporting StationIDs',
      icon: Radio,
      accent: 'border-l-emerald-600 dark:border-l-emerald-400',
      iconBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
  ];

  return (
    <section aria-label="Summary metrics" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className={`group rounded-xl border border-slate-200 border-l-4 ${card.accent} bg-white p-4 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium uppercase tracking-wider text-slate-500 transition-colors duration-200 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-slate-300">
                  {card.label}
                </p>
                <p className="font-mono-tabular mt-1.5 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  {isLoading && summary.totalRecords === 0 ? '—' : card.value.toLocaleString()}
                </p>
                <p className="mt-1 truncate text-xs text-slate-500 dark:text-slate-400">
                  {card.subtitle}
                </p>
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-110 ${card.iconBg}`}>
                <Icon className="h-4.5 w-4.5" />
              </div>
            </div>
          </div>
        );
      })}
    </section>
  );
}
