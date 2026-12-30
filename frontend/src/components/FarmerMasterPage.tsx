import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  FileText,
  Inbox,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useFarmersMaster } from '../hooks/useFarmersMaster';
import type { EnableStatus, Farmer, FarmerSortField } from '../types/farmer';
import { downloadFarmersTemplateCsv } from '../utils/farmerImportParser';
import { FarmerFormModal } from './FarmerFormModal';
import { FarmerImportModal } from './FarmerImportModal';
import { Pagination } from './Pagination';

const COLUMNS: Array<{ key: FarmerSortField; label: string; align?: 'left' | 'center' }> = [
  { key: 'stationId', label: 'STATION ID' },
  { key: 'farmerCode', label: 'FARMER CODE' },
  { key: 'farmerName', label: 'FARMER NAME' },
  { key: 'mobileNumber', label: 'MOBILE NUMBER' },
  { key: 'enable', label: 'ENABLE', align: 'center' },
];

export function FarmerMasterPage() {
  const master = useFarmersMaster();

  const [searchDraft, setSearchDraft] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingFarmer, setEditingFarmer] = useState<Farmer | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deletingFarmer, setDeletingFarmer] = useState<Farmer | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Debounce search input so typing filters smoothly against backend
  useEffect(() => {
    const timer = window.setTimeout(() => {
      master.setSearchFilter(searchDraft);
    }, 220);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchDraft]);

  // Auto-dismiss status toast
  useEffect(() => {
    if (!master.statusMessage) return;
    const timer = window.setTimeout(() => master.setStatusMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [master.statusMessage, master.setStatusMessage]);

  const hasActiveFilters = Boolean(
    master.filters.stationId || master.filters.search.trim() || master.filters.enable
  );

  const handleConfirmDelete = async () => {
    if (!deletingFarmer) return;
    setIsDeleting(true);
    try {
      await master.handleDelete(deletingFarmer.id);
      setDeletingFarmer(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Dark Header Banner matching reference design */}
      <section className="rounded-xl border border-slate-800 bg-slate-900 px-5 py-4 text-white shadow-sm transition-shadow duration-200 hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-white">Farmer Master</h2>
            <p className="mt-0.5 text-xs text-slate-300">Manage farmer records</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingFarmer(null);
                setFormOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-blue-500 hover:shadow-sm active:translate-y-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create</span>
            </button>

            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:bg-rose-500 hover:shadow-sm active:translate-y-0"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import</span>
            </button>

            <button
              type="button"
              onClick={downloadFarmersTemplateCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-500 hover:bg-slate-700 hover:text-white active:translate-y-0"
              title="Download CSV import template"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Template</span>
            </button>

            <button
              type="button"
              onClick={master.handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-100 transition-all duration-150 hover:-translate-y-0.5 hover:border-teal-500 hover:bg-slate-700 hover:text-white active:translate-y-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </section>

      {/* Success Toast */}
      {master.statusMessage && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 shadow-2xs dark:border-emerald-800/70 dark:bg-emerald-950/50 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <span>{master.statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => master.setStatusMessage(null)}
            className="rounded p-0.5 hover:bg-emerald-200/50 dark:hover:bg-emerald-800/50"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Filter Bar Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-2xs transition-shadow duration-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {/* FILTER BY STATION ID */}
          <div>
            <label
              htmlFor="farmers-filter-station"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              FILTER BY STATION ID
            </label>
            <select
              id="farmers-filter-station"
              value={master.filters.stationId}
              onChange={(e) => master.setStationFilter(e.target.value)}
              className="w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none transition hover:border-teal-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500"
            >
              <option value="">-- All Stations --</option>
              {master.stations.map((station) => (
                <option key={station} value={station}>
                  {station}
                </option>
              ))}
            </select>
          </div>

          {/* SEARCH BY NAME OR CODE */}
          <div className="lg:col-span-2">
            <label
              htmlFor="farmers-search-input"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              SEARCH
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                id="farmers-search-input"
                type="text"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                placeholder="Search by name or code..."
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs text-slate-900 outline-none transition hover:border-teal-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500"
              />
              {searchDraft && (
                <button
                  type="button"
                  onClick={() => setSearchDraft('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition hover:text-slate-600 dark:hover:text-slate-200"
                  aria-label="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* ENABLE STATUS */}
          <div>
            <label
              htmlFor="farmers-filter-enable"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              ENABLE
            </label>
            <div className="flex items-center gap-2">
              <select
                id="farmers-filter-enable"
                value={master.filters.enable}
                onChange={(e) => master.setEnableFilter(e.target.value as '' | EnableStatus)}
                className="w-full cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 outline-none transition hover:border-teal-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-teal-500"
              >
                <option value="">All</option>
                <option value="Yes">Yes</option>
                <option value="No">No</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchDraft('');
                    master.clearFilters();
                  }}
                  className="shrink-0 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-600 transition-all duration-150 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Farmers Data Table */}
      {master.error ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-rose-200 bg-white p-8 text-center shadow-2xs dark:border-rose-900/60 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-slate-900 dark:text-slate-100">
            Unable to load farmer records
          </h3>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">{master.error}</p>
          <button
            type="button"
            onClick={() => void master.loadFarmers()}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xs transition-shadow duration-200 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="max-h-[calc(100vh-370px)] min-h-[340px] overflow-auto">
            <table className="w-full border-collapse text-left text-xs sm:text-[13px]">
              <thead className="sticky top-0 z-20 border-b border-slate-200 bg-slate-50/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-800/95">
                <tr>
                  {COLUMNS.map((col) => {
                    const isSorted = master.sortBy === col.key;
                    return (
                      <th
                        key={col.key}
                        scope="col"
                        className="whitespace-nowrap px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-slate-600 select-none transition-colors duration-150 hover:bg-slate-100/90 dark:text-slate-300 dark:hover:bg-slate-700/70"
                      >
                        <button
                          type="button"
                          onClick={() => master.handleSort(col.key)}
                          className={`group inline-flex w-full items-center gap-1 transition-colors duration-150 hover:text-teal-700 dark:hover:text-teal-300 ${
                            col.align === 'center' ? 'justify-center text-center' : 'justify-start text-left'
                          }`}
                        >
                          <span>{col.label}</span>
                          {isSorted ? (
                            master.sortOrder === 'ASC' ? (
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
                  <th
                    scope="col"
                    className="whitespace-nowrap px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-slate-600 select-none dark:text-slate-300"
                  >
                    ACTIONS
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {master.isLoading && master.farmers.length === 0 ? (
                  Array.from({ length: 6 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      {Array.from({ length: 6 }).map((__, colIdx) => (
                        <td key={colIdx} className="px-4 py-3">
                          <div className="h-4 rounded bg-slate-100 dark:bg-slate-800" />
                        </td>
                      ))}
                    </tr>
                  ))
                ) : master.farmers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-16 text-center">
                      <div className="mx-auto flex max-w-md flex-col items-center">
                        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                          <Inbox className="h-5 w-5" />
                        </div>
                        <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {hasActiveFilters ? 'No farmers match your search or filter' : 'No farmer records yet'}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {hasActiveFilters
                            ? 'Try adjusting the Station ID filter, Enable status, or search term.'
                            : 'Click + Create to add a farmer online or Import to upload a CSV/JSON file.'}
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  master.farmers.map((farmer) => (
                    <tr
                      key={farmer.id}
                      className="group transition-colors duration-150 hover:bg-teal-50/60 dark:hover:bg-teal-950/35"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular font-medium text-teal-700 dark:text-teal-300">
                        {farmer.stationId}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {farmer.farmerCode}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800 dark:text-slate-200">
                        {farmer.farmerName}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono-tabular text-slate-600 dark:text-slate-300">
                        {farmer.mobileNumber || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => void master.handleToggleEnable(farmer)}
                          title="Click to toggle Yes / No"
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all duration-150 hover:scale-105 ${
                            farmer.enable === 'Yes'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800/70 dark:bg-rose-950/60 dark:text-rose-300'
                          }`}
                        >
                          {farmer.enable}
                        </button>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingFarmer(farmer);
                              setFormOpen(true);
                            }}
                            className="rounded-md p-1.5 text-amber-600 transition-all duration-150 hover:scale-110 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/50"
                            title="Edit farmer"
                            aria-label={`Edit ${farmer.farmerName}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingFarmer(farmer)}
                            className="rounded-md p-1.5 text-slate-400 transition-all duration-150 hover:scale-110 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                            title="Delete farmer"
                            aria-label={`Delete ${farmer.farmerName}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Pagination
        pagination={master.pagination}
        onPageChange={master.setPage}
        onLimitChange={master.handleLimitChange}
      />

      <FarmerFormModal
        isOpen={formOpen}
        editingFarmer={editingFarmer}
        stations={master.stations}
        onClose={() => {
          setFormOpen(false);
          setEditingFarmer(null);
        }}
        onSubmit={async (input) => {
          if (editingFarmer) {
            await master.handleUpdate(editingFarmer.id, input);
          } else {
            await master.handleCreate(input);
          }
        }}
      />

      <FarmerImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImport={master.handleImport}
      />

      {/* Delete Confirmation Modal */}
      {deletingFarmer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
          onClick={() => setDeletingFarmer(null)}
        >
          <div
            className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Delete Farmer Record?
            </h3>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {deletingFarmer.farmerName}
              </span>{' '}
              (Code: <span className="font-mono-tabular">{deletingFarmer.farmerCode}</span>, Station:{' '}
              <span className="font-mono-tabular">{deletingFarmer.stationId}</span>)?
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingFarmer(null)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
