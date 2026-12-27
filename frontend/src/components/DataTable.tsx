import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Inbox,
  RefreshCw,
} from 'lucide-react';
import type { MilkRecord, SortableField, SortOrder, TableDensity } from '../types/record';

interface DataTableProps {
  records: MilkRecord[];
  sortBy: SortableField;
  sortOrder: SortOrder;
  density: TableDensity;
  isLoading: boolean;
  error: string | null;
  isFiltered: boolean;
  highlightedIds: Set<number>;
  onSort: (field: SortableField) => void;
  onRetry: () => void;
  onClearFilters: () => void;
  onSelectRecord: (record: MilkRecord) => void;
}

interface ColumnDef {
  key: keyof MilkRecord;
  label: string;
  align: 'left' | 'right' | 'center';
  minWidth: string;
  isDecimal?: boolean;
}

const COLUMNS: ColumnDef[] = [
  { key: 'SRNO', label: 'SRNO', align: 'right', minWidth: 'min-w-[74px]' },
  { key: 'IDNO', label: 'IDNO', align: 'right', minWidth: 'min-w-[74px]' },
  { key: 'receivedAt', label: 'DATE & TIME', align: 'left', minWidth: 'min-w-[155px]' },
  { key: 'SHIFT', label: 'SHIFT', align: 'center', minWidth: 'min-w-[74px]' },
  { key: 'Animal', label: 'Animal', align: 'center', minWidth: 'min-w-[74px]' },
  { key: 'RecordType', label: 'RecordType', align: 'right', minWidth: 'min-w-[98px]' },
  { key: 'FatVal', label: 'FatVal', align: 'right', minWidth: 'min-w-[80px]', isDecimal: true },
  { key: 'FEntry', label: 'FEntry', align: 'center', minWidth: 'min-w-[76px]' },
  { key: 'SnfVal', label: 'SnfVal', align: 'right', minWidth: 'min-w-[80px]', isDecimal: true },
  { key: 'ClrVal', label: 'ClrVal', align: 'right', minWidth: 'min-w-[80px]', isDecimal: true },
  { key: 'Water', label: 'Water', align: 'right', minWidth: 'min-w-[74px]' },
  { key: 'Ltr', label: 'Ltr', align: 'right', minWidth: 'min-w-[84px]', isDecimal: true },
  { key: 'Rate', label: 'Rate', align: 'right', minWidth: 'min-w-[84px]', isDecimal: true },
  { key: 'Rs', label: 'Rs', align: 'right', minWidth: 'min-w-[96px]', isDecimal: true },
  { key: 'Protine', label: 'Protine', align: 'right', minWidth: 'min-w-[84px]', isDecimal: true },
  { key: 'Lacto', label: 'Lacto', align: 'right', minWidth: 'min-w-[80px]', isDecimal: true },
  { key: 'StationID', label: 'StationID', align: 'left', minWidth: 'min-w-[160px]' },
];

const ANIMAL_TITLE: Record<MilkRecord['Animal'], string> = {
  C: 'Cow (C)',
  B: 'Buffalo (B)',
  M: 'Mixed (M)',
  A: 'Other (A)',
};

function formatDecimal(val: number): string {
  return Number(val).toFixed(2);
}

function formatDateAndTime(receivedAt: string, time: string): string {
  // If TIME already includes a date (e.g. "2026-12-27 10:35" or "27-12-2026 10:35"), format cleanly without duplicating date
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})$/.exec(time.trim());
  if (isoMatch) {
    const parsed = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    if (!Number.isNaN(parsed.getTime())) {
      const datePart = parsed.toLocaleDateString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      return `${datePart}, ${isoMatch[4]}`;
    }
  }

  const dmyMatch = /^(\d{2})[-/](\d{2})[-/](\d{4})[T ](\d{2}:\d{2})$/.exec(time.trim());
  if (dmyMatch) {
    const parsed = new Date(Number(dmyMatch[3]), Number(dmyMatch[2]) - 1, Number(dmyMatch[1]));
    if (!Number.isNaN(parsed.getTime())) {
      const datePart = parsed.toLocaleDateString(undefined, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      return `${datePart}, ${dmyMatch[4]}`;
    }
  }

  const date = new Date(receivedAt);
  if (Number.isNaN(date.getTime())) return time;
  const datePart = date.toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return `${datePart}, ${time}`;
}

export function DataTable({
  records,
  sortBy,
  sortOrder,
  density,
  isLoading,
  error,
  isFiltered,
  highlightedIds,
  onSort,
  onRetry,
  onClearFilters,
  onSelectRecord,
}: DataTableProps) {
  const cellPadding = density === 'compact' ? 'px-3 py-1.5' : 'px-3.5 py-2.5';

  if (error) {
    return (
      <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-rose-200 bg-white p-8 text-center shadow-2xs dark:border-rose-900/60 dark:bg-slate-900">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
          Unable to load monitoring records
        </h3>
        <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Connection
        </button>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs transition-shadow duration-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="max-h-[calc(100vh-340px)] min-h-[360px] overflow-auto">
        <table className="w-full border-collapse text-left text-xs sm:text-[13px]">
          <thead className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-800/95">
            <tr>
              {COLUMNS.map((col) => {
                const isSorted = sortBy === col.key;
                const alignClass =
                  col.align === 'right'
                    ? 'justify-end text-right'
                    : col.align === 'center'
                      ? 'justify-center text-center'
                      : 'justify-start text-left';

                return (
                  <th
                    key={col.key}
                    scope="col"
                    className={`${col.minWidth} whitespace-nowrap px-3.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600 select-none transition-colors duration-150 hover:bg-slate-100/90 dark:text-slate-300 dark:hover:bg-slate-700/70`}
                  >
                    <button
                      type="button"
                      onClick={() => onSort(col.key as SortableField)}
                      className={`group inline-flex w-full items-center gap-1 transition-colors duration-150 hover:text-teal-700 dark:hover:text-teal-300 ${alignClass}`}
                      title={`Sort by ${col.label}`}
                    >
                      <span>{col.label}</span>
                      {isSorted ? (
                        sortOrder === 'ASC' ? (
                          <ArrowUp className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <ArrowDown className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                        )
                      ) : (
                        <ArrowUpDown className="h-3 w-3 opacity-35 transition-opacity duration-150 group-hover:opacity-90" />
                      )}
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {isLoading && records.length === 0 ? (
              Array.from({ length: 8 }).map((_, rowIdx) => (
                <tr key={rowIdx} className="animate-pulse">
                  {COLUMNS.map((col) => (
                    <td key={col.key} className={cellPadding}>
                      <div className="h-4 rounded bg-slate-100 dark:bg-slate-800" />
                    </td>
                  ))}
                </tr>
              ))
            ) : records.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-6 py-16 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      <Inbox className="h-5 w-5" />
                    </div>
                    <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {isFiltered ? 'No records match your filters' : 'No milk records received yet'}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {isFiltered
                        ? 'Try adjusting or clearing the SHIFT or StationID filter to view records.'
                        : 'Incoming data sent to POST /api/v1/records will appear here automatically in real time.'}
                    </p>
                    {isFiltered && (
                      <button
                        type="button"
                        onClick={onClearFilters}
                        className="mt-4 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              records.map((record) => {
                const isHighlighted = highlightedIds.has(record.id);
                return (
                  <tr
                    key={record.id}
                    onClick={() => onSelectRecord(record)}
                    className={`group cursor-pointer transition-colors duration-150 hover:bg-teal-50/60 dark:hover:bg-teal-950/35 ${
                      isHighlighted ? 'animate-row-highlight' : ''
                    }`}
                    title={`Record #${record.id} • Received ${new Date(record.receivedAt).toLocaleString()} (Click to inspect)`}
                  >
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right font-medium text-slate-900 dark:text-slate-100`}>
                      {record.SRNO}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-700 dark:text-slate-300`}>
                      {record.IDNO}
                    </td>
                    <td
                      className={`${cellPadding} font-mono-tabular whitespace-nowrap text-left text-slate-700 dark:text-slate-300`}
                      title={`Device TIME: ${record.TIME} • Received: ${new Date(record.receivedAt).toLocaleString()}`}
                    >
                      {formatDateAndTime(record.receivedAt, record.TIME)}
                    </td>
                    <td className={`${cellPadding} whitespace-nowrap text-center`}>
                      {record.SHIFT === 'M' ? (
                        <span
                          className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-amber-800 transition-transform duration-150 group-hover:scale-105 dark:border-amber-800/70 dark:bg-amber-950/60 dark:text-amber-300"
                          title="Morning Shift (M)"
                        >
                          M
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-indigo-800 transition-transform duration-150 group-hover:scale-105 dark:border-indigo-800/70 dark:bg-indigo-950/60 dark:text-indigo-300"
                          title="Evening Shift (E)"
                        >
                          E
                        </span>
                      )}
                    </td>
                    <td className={`${cellPadding} whitespace-nowrap text-center`}>
                      <span
                        className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-slate-100 px-1.5 font-mono-tabular text-[11px] font-semibold text-slate-700 transition-transform duration-150 group-hover:scale-105 dark:bg-slate-800 dark:text-slate-200"
                        title={ANIMAL_TITLE[record.Animal]}
                      >
                        {record.Animal}
                      </span>
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-600 dark:text-slate-300`}>
                      {record.RecordType}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right font-medium text-slate-800 dark:text-slate-200`}>
                      {formatDecimal(record.FatVal)}
                    </td>
                    <td className={`${cellPadding} whitespace-nowrap text-center`}>
                      {record.FEntry === 'A' ? (
                        <span
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-emerald-700 transition-transform duration-150 group-hover:scale-105 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300"
                          title="Auto Entry (A)"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          A
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-slate-700 transition-transform duration-150 group-hover:scale-105 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          title="Manual Entry (M)"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          M
                        </span>
                      )}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-700 dark:text-slate-300`}>
                      {formatDecimal(record.SnfVal)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-700 dark:text-slate-300`}>
                      {formatDecimal(record.ClrVal)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right ${
                      record.Water > 0
                        ? 'font-semibold text-amber-700 dark:text-amber-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}>
                      {record.Water}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right font-medium text-slate-800 dark:text-slate-200`}>
                      {formatDecimal(record.Ltr)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-700 dark:text-slate-300`}>
                      {formatDecimal(record.Rate)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right font-semibold text-slate-900 dark:text-slate-100`}>
                      {formatDecimal(record.Rs)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-700 dark:text-slate-300`}>
                      {formatDecimal(record.Protine)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-right text-slate-700 dark:text-slate-300`}>
                      {formatDecimal(record.Lacto)}
                    </td>
                    <td className={`${cellPadding} font-mono-tabular whitespace-nowrap text-left font-medium text-teal-700 dark:text-teal-300`}>
                      {record.StationID}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
