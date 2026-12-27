import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from 'lucide-react';
import type { PaginationMeta } from '../types/record';

interface PaginationProps {
  pagination: PaginationMeta;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
}

const PAGE_SIZES = [25, 50, 100, 200];

export function Pagination({ pagination, onPageChange, onLimitChange }: PaginationProps) {
  const { page, limit, totalRecords, totalPages } = pagination;
  const start = totalRecords === 0 ? 0 : (page - 1) * limit + 1;
  const end = Math.min(page * limit, totalRecords);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-2xs transition-shadow duration-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center gap-4">
        <div className="text-slate-600 dark:text-slate-400">
          Showing{' '}
          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
            {start.toLocaleString()}–{end.toLocaleString()}
          </span>{' '}
          of{' '}
          <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
            {totalRecords.toLocaleString()}
          </span>{' '}
          matching records
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="page-size-select" className="text-slate-500 dark:text-slate-400">
            Rows per page:
          </label>
          <select
            id="page-size-select"
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="cursor-pointer rounded-md border border-slate-200 bg-white px-2 py-1 font-mono-tabular text-xs font-medium text-slate-800 outline-none transition-colors duration-150 hover:border-teal-400 focus:border-teal-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={page <= 1}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700 hover:shadow-2xs active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
          aria-label="First page"
          title="First page"
        >
          <ChevronsLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700 hover:shadow-2xs active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Prev</span>
        </button>

        <span className="px-2.5 font-mono-tabular text-slate-700 dark:text-slate-200">
          Page <span className="font-semibold">{page}</span> of{' '}
          <span className="font-semibold">{totalPages}</span>
        </span>

        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-slate-700 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700 hover:shadow-2xs active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
        >
          <span>Next</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={page >= totalPages}
          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-400 hover:bg-teal-50/50 hover:text-teal-700 hover:shadow-2xs active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:border-teal-500 dark:hover:bg-slate-700 dark:hover:text-teal-300"
          aria-label="Last page"
          title="Last page"
        >
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
