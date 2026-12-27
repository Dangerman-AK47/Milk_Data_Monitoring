import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchHealth, fetchRecords, fetchStations } from '../services/api';
import type {
  ActiveFilters,
  HealthResponse,
  MilkRecord,
  PaginationMeta,
  RecordsSummary,
  SortableField,
  SortOrder,
} from '../types/record';
import { useRealtimeEvents } from './useRealtimeEvents';

const DEFAULT_SUMMARY: RecordsSummary = {
  totalRecords: 0,
  morningRecords: 0,
  eveningRecords: 0,
  activeStations: 0,
  lastReceivedAt: null,
};

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 25,
  totalRecords: 0,
  totalPages: 1,
};

function matchesActiveFilters(record: MilkRecord, filters: ActiveFilters): boolean {
  if (filters.shift && record.SHIFT !== filters.shift) {
    return false;
  }
  if (filters.stationId.trim()) {
    const query = filters.stationId.trim().toLowerCase();
    if (!record.StationID.toLowerCase().includes(query)) {
      return false;
    }
  }
  return true;
}

export function useRecordsDashboard() {
  const [records, setRecords] = useState<MilkRecord[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(DEFAULT_PAGINATION);
  const [summary, setSummary] = useState<RecordsSummary>(DEFAULT_SUMMARY);
  const [stations, setStations] = useState<string[]>([]);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [apiReachable, setApiReachable] = useState<boolean>(true);

  const [filters, setFilters] = useState<ActiveFilters>({ shift: '', stationId: '' });
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [sortBy, setSortBy] = useState<SortableField>('receivedAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [realtimeEnabled, setRealtimeEnabled] = useState<boolean>(true);
  const [highlightedIds, setHighlightedIds] = useState<Set<number>>(new Set());
  const [pendingNewCount, setPendingNewCount] = useState<number>(0);

  const abortRef = useRef<AbortController | null>(null);
  const stateRef = useRef({ filters, page, limit, sortBy, sortOrder, stations });
  stateRef.current = { filters, page, limit, sortBy, sortOrder, stations };

  const loadRecords = useCallback(
    async (options?: { silent?: boolean }) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (options?.silent) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setError(null);

      try {
        const res = await fetchRecords(
          { filters, page, limit, sortBy, sortOrder },
          controller.signal
        );
        setRecords(res.data);
        setPagination(res.pagination);
        setSummary(res.summary);
        setApiReachable(true);
        setPendingNewCount(0);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load milk monitoring records');
        setApiReachable(false);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [filters, page, limit, sortBy, sortOrder]
  );

  const loadStations = useCallback(async () => {
    try {
      const res = await fetchStations();
      setStations(res.data.stations);
    } catch {
      // Non-blocking error; stations list remains last known
    }
  }, []);

  const loadHealth = useCallback(async () => {
    try {
      const res = await fetchHealth();
      setHealth(res);
      setApiReachable(true);
    } catch {
      setHealth(null);
      setApiReachable(false);
    }
  }, []);

  useEffect(() => {
    void loadRecords();
    return () => abortRef.current?.abort();
  }, [loadRecords]);

  useEffect(() => {
    void loadStations();
    void loadHealth();
    const timer = window.setInterval(() => {
      void loadHealth();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [loadStations, loadHealth]);

  const handleRealtimeRecord = useCallback((incoming: MilkRecord) => {
    const current = stateRef.current;

    setStations((prev) => {
      if (prev.includes(incoming.StationID)) return prev;
      return [...prev, incoming.StationID].sort((a, b) => a.localeCompare(b));
    });

    if (!matchesActiveFilters(incoming, current.filters)) {
      return;
    }

    const isNewStationForFilter = !current.stations.includes(incoming.StationID);

    setSummary((prev) => ({
      totalRecords: prev.totalRecords + 1,
      morningRecords: prev.morningRecords + (incoming.SHIFT === 'M' ? 1 : 0),
      eveningRecords: prev.eveningRecords + (incoming.SHIFT === 'E' ? 1 : 0),
      activeStations: prev.activeStations + (isNewStationForFilter ? 1 : 0),
      lastReceivedAt: incoming.receivedAt,
    }));

    setPagination((prev) => {
      const nextTotal = prev.totalRecords + 1;
      return {
        ...prev,
        totalRecords: nextTotal,
        totalPages: Math.max(1, Math.ceil(nextTotal / prev.limit)),
      };
    });

    const isDefaultLatestView =
      current.page === 1 &&
      current.sortBy === 'receivedAt' &&
      current.sortOrder === 'DESC';

    if (isDefaultLatestView) {
      setRecords((prev) => {
        if (prev.some((r) => r.id === incoming.id)) {
          return prev;
        }
        return [incoming, ...prev].slice(0, current.limit);
      });

      setHighlightedIds((prev) => {
        const next = new Set(prev);
        next.add(incoming.id);
        return next;
      });

      window.setTimeout(() => {
        setHighlightedIds((prev) => {
          const next = new Set(prev);
          next.delete(incoming.id);
          return next;
        });
      }, 2000);
    } else {
      setPendingNewCount((c) => c + 1);
    }
  }, []);

  const { realtimeStatus } = useRealtimeEvents({
    enabled: realtimeEnabled,
    onRecordCreated: handleRealtimeRecord,
  });

  const applyFilters = useCallback((nextFilters: ActiveFilters) => {
    setFilters(nextFilters);
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ shift: '', stationId: '' });
    setPage(1);
  }, []);

  const removeFilter = useCallback((key: keyof ActiveFilters) => {
    setFilters((prev) => ({
      ...prev,
      [key]: '',
    }));
    setPage(1);
  }, []);

  const handleLimitChange = useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  const handleSort = useCallback((field: SortableField) => {
    setSortBy((prevField) => {
      if (prevField === field) {
        setSortOrder((prevOrder) => (prevOrder === 'DESC' ? 'ASC' : 'DESC'));
        return prevField;
      }
      setSortOrder('DESC');
      return field;
    });
    setPage(1);
  }, []);

  const refreshAll = useCallback(async () => {
    await Promise.all([loadRecords({ silent: true }), loadStations(), loadHealth()]);
  }, [loadRecords, loadStations, loadHealth]);

  const jumpToLatest = useCallback(() => {
    setSortBy('receivedAt');
    setSortOrder('DESC');
    setPage(1);
    setPendingNewCount(0);
  }, []);

  return {
    records,
    pagination,
    summary,
    stations,
    health,
    apiReachable,
    filters,
    page,
    limit,
    sortBy,
    sortOrder,
    isLoading,
    isRefreshing,
    error,
    realtimeEnabled,
    realtimeStatus,
    highlightedIds,
    pendingNewCount,
    setPage,
    setRealtimeEnabled,
    applyFilters,
    clearFilters,
    removeFilter,
    handleLimitChange,
    handleSort,
    refreshAll,
    jumpToLatest,
  };
}
