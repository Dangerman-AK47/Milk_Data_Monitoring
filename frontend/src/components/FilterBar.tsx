import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Filter, Radio, Search, SunMoon, X } from 'lucide-react';
import type { ActiveFilters, ShiftValue } from '../types/record';

interface FilterBarProps {
  filters: ActiveFilters;
  stations: string[];
  totalMatching: number;
  pendingNewCount: number;
  onApplyFilters: (next: ActiveFilters) => void;
  onClearFilters: () => void;
  onRemoveFilter: (key: keyof ActiveFilters) => void;
  onJumpToLatest: () => void;
}

type ActiveFilterTab = 'shift' | 'stationId' | null;

export function FilterBar({
  filters,
  stations,
  totalMatching,
  pendingNewCount,
  onApplyFilters,
  onClearFilters,
  onRemoveFilter,
  onJumpToLatest,
}: FilterBarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveFilterTab>(null);
  const [draftStation, setDraftStation] = useState<string>(filters.stationId);

  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftStation(filters.stationId);
  }, [filters.stationId]);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const activeCount = (filters.shift ? 1 : 0) + (filters.stationId.trim() ? 1 : 0);

  const filteredStationSuggestions = useMemo(() => {
    const query = draftStation.trim().toLowerCase();
    if (!query) return stations;
    return stations.filter((s) => s.toLowerCase().includes(query));
  }, [stations, draftStation]);

  const handleSelectShift = (nextShift: '' | ShiftValue) => {
    onApplyFilters({
      shift: nextShift,
      stationId: filters.stationId,
    });
  };

  const handleSelectStation = (nextStation: string) => {
    setDraftStation(nextStation);
    onApplyFilters({
      shift: filters.shift,
      stationId: nextStation.trim(),
    });
  };

  const handleStationFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onApplyFilters({
      shift: filters.shift,
      stationId: draftStation.trim(),
    });
  };

  const handleClear = () => {
    setDraftStation('');
    onClearFilters();
    setActiveTab(null);
    setIsOpen(false);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Filter Popover Trigger */}
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
            }}
            aria-expanded={isOpen}
            className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:shadow-sm active:translate-y-0 ${
              activeCount > 0 || isOpen
                ? 'border-teal-600 bg-teal-50 text-teal-800 hover:bg-teal-100/80 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200 dark:hover:bg-teal-900/60'
                : 'border-slate-200 bg-white text-slate-700 hover:border-teal-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:bg-slate-800'
            }`}
          >
            <Filter className="h-4 w-4" />
            <span>Filter</span>
            {activeCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-teal-600 px-1.5 text-xs font-semibold text-white dark:bg-teal-500 dark:text-slate-950">
                {activeCount}
              </span>
            )}
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>

          {isOpen && (
            <div className="absolute left-0 top-full z-40 mt-2 w-[330px] sm:w-[390px] rounded-xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-800">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Filter Records
                </h2>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label="Close filter panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Two primary filter category buttons: Shift and Station ID */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab((prev) => (prev === 'shift' ? null : 'shift'))}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs ${
                    activeTab === 'shift'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                      : filters.shift
                        ? 'border-amber-300 bg-amber-50/70 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SunMoon className="h-3.5 w-3.5" />
                    <span>Shift</span>
                  </span>
                  <span className="font-mono-tabular text-[11px] opacity-80">
                    {filters.shift ? filters.shift : 'All'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab((prev) => (prev === 'stationId' ? null : 'stationId'))}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-all duration-150 hover:-translate-y-0.5 hover:shadow-xs ${
                    activeTab === 'stationId'
                      ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                      : filters.stationId.trim()
                        ? 'border-teal-300 bg-teal-50/70 text-teal-800 dark:border-teal-700 dark:bg-teal-950/40 dark:text-teal-200'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Radio className="h-3.5 w-3.5" />
                    <span>Station ID</span>
                  </span>
                  <span className="font-mono-tabular max-w-[70px] truncate text-[11px] opacity-80">
                    {filters.stationId.trim() ? filters.stationId.trim() : 'All'}
                  </span>
                </button>
              </div>

              {/* Helper prompt when neither button is selected yet */}
              {activeTab === null && (
                <p className="mt-3 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800/40 dark:text-slate-400">
                  Select <span className="font-semibold text-slate-700 dark:text-slate-200">Shift</span> or{' '}
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Station ID</span> above to filter records.
                </p>
              )}

              {/* Shift Options Panel */}
              {activeTab === 'shift' && (
                <div className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Select Shift
                  </p>
                  {(
                    [
                      { value: '', label: 'All Shifts', badge: 'ALL' },
                      { value: 'M', label: 'Morning (M)', badge: 'M' },
                      { value: 'E', label: 'Evening (E)', badge: 'E' },
                    ] as const
                  ).map((option) => {
                    const selected = filters.shift === option.value;
                    return (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => handleSelectShift(option.value)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all duration-150 hover:translate-x-0.5 ${
                          selected
                            ? 'border-teal-600 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/60 dark:text-teal-100'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <span className="font-mono-tabular inline-flex min-w-7 items-center justify-center rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            {option.badge}
                          </span>
                          <span>{option.label}</span>
                        </span>
                        {selected && <Check className="h-4 w-4 text-teal-600 dark:text-teal-400" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Station ID Options & Search Panel */}
              {activeTab === 'stationId' && (
                <form
                  onSubmit={handleStationFormSubmit}
                  className="mt-3 space-y-2.5 border-t border-slate-100 pt-3 dark:border-slate-800"
                >
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Select or Search Station ID
                  </p>
                  <div className="flex gap-1.5">
                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                      <input
                        id="filter-station-id"
                        type="text"
                        maxLength={40}
                        value={draftStation}
                        onChange={(e) => setDraftStation(e.target.value)}
                        placeholder="Type partial or exact StationID..."
                        className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pl-8 pr-7 text-xs text-slate-900 outline-none transition hover:border-slate-400 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600"
                      />
                      {draftStation && (
                        <button
                          type="button"
                          onClick={() => handleSelectStation('')}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                          aria-label="Clear StationID"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <button
                      type="submit"
                      className="rounded-lg bg-teal-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
                    >
                      Apply
                    </button>
                  </div>

                  <div className="max-h-44 space-y-1 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-800/80">
                    <button
                      type="button"
                      onClick={() => handleSelectStation('')}
                      className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium transition ${
                        !filters.stationId.trim()
                          ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950'
                          : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      <span>All Stations</span>
                      {!filters.stationId.trim() && <Check className="h-3.5 w-3.5" />}
                    </button>

                    {filteredStationSuggestions.length === 0 ? (
                      <p className="px-2.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
                        No matching stations found. Click Apply to filter by partial text.
                      </p>
                    ) : (
                      filteredStationSuggestions.map((station) => {
                        const selected = filters.stationId.trim().toLowerCase() === station.toLowerCase();
                        return (
                          <button
                            key={station}
                            type="button"
                            onClick={() => handleSelectStation(station)}
                            className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-mono-tabular transition ${
                              selected
                                ? 'bg-teal-600 text-white dark:bg-teal-500 dark:text-slate-950'
                                : 'text-slate-700 hover:bg-white dark:text-slate-200 dark:hover:bg-slate-700'
                            }`}
                          >
                            <span className="truncate">{station}</span>
                            {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })
                    )}
                  </div>
                </form>
              )}

              <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleClear}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  Clear Filters
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Active Filter Chips */}
        {filters.shift && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-xs dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200 dark:hover:border-amber-700">
            <span>SHIFT: {filters.shift === 'M' ? 'Morning (M)' : 'Evening (E)'}</span>
            <button
              type="button"
              onClick={() => onRemoveFilter('shift')}
              className="rounded-full p-0.5 transition hover:scale-110 hover:bg-amber-200/60 dark:hover:bg-amber-800/60"
              aria-label="Remove SHIFT filter"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )}

        {filters.stationId.trim() && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-xs dark:border-teal-800/70 dark:bg-teal-950/50 dark:text-teal-200 dark:hover:border-teal-700">
            <span>
              StationID: <span className="font-mono-tabular">{filters.stationId.trim()}</span>
            </span>
            <button
              type="button"
              onClick={() => onRemoveFilter('stationId')}
              className="rounded-full p-0.5 transition hover:scale-110 hover:bg-teal-200/60 dark:hover:bg-teal-800/60"
              aria-label="Remove StationID filter"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )}

        {activeCount > 0 && (
          <button
            type="button"
            onClick={onClearFilters}
            className="text-xs font-medium text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline dark:text-slate-400 dark:hover:text-slate-200"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Right side: record count + pending realtime notification */}
      <div className="flex flex-wrap items-center gap-2.5">
        {pendingNewCount > 0 && (
          <button
            type="button"
            onClick={onJumpToLatest}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal-300 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800 shadow-2xs transition hover:bg-teal-100 dark:border-teal-700 dark:bg-teal-950/70 dark:text-teal-200 dark:hover:bg-teal-900/70"
          >
            <span className="h-2 w-2 rounded-full bg-teal-500 animate-pulse" />
            <span>{pendingNewCount} new record{pendingNewCount > 1 ? 's' : ''} arrived — View latest</span>
          </button>
        )}

        <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-500 transition-all duration-200 hover:border-slate-300 hover:text-slate-700 hover:shadow-2xs dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:border-slate-700 dark:hover:text-slate-200">
          Total matching:{' '}
          <span className="font-mono-tabular font-semibold text-slate-800 dark:text-slate-100">
            {totalMatching.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
