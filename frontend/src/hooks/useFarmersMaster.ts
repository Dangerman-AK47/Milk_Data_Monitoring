import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildFarmersExportUrl,
  createFarmer,
  deleteFarmer,
  fetchFarmers,
  importFarmers,
  updateFarmer,
} from '../services/api';
import type {
  BulkImportSummary,
  Farmer,
  FarmerFilters,
  FarmerInput,
  FarmerSortField,
  SortOrder,
} from '../types/farmer';
import type { PaginationMeta } from '../types/record';

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  limit: 25,
  totalRecords: 0,
  totalPages: 1,
};

export function useFarmersMaster() {
  const [farmers, setFarmers] = useState<Farmer[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>(DEFAULT_PAGINATION);
  const [stations, setStations] = useState<string[]>([]);

  const [filters, setFilters] = useState<FarmerFilters>({
    stationId: '',
    search: '',
    enable: '',
  });
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(25);
  const [sortBy, setSortBy] = useState<FarmerSortField>('id');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const loadFarmers = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetchFarmers(
        { filters, page, limit, sortBy, sortOrder },
        controller.signal
      );
      setFarmers(res.data);
      setPagination(res.pagination);
      setStations(res.stations);
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Failed to load farmer records');
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [filters, page, limit, sortBy, sortOrder]);

  useEffect(() => {
    void loadFarmers();
    return () => abortRef.current?.abort();
  }, [loadFarmers]);

  const setStationFilter = useCallback((stationId: string) => {
    setFilters((prev) => ({ ...prev, stationId }));
    setPage(1);
  }, []);

  const setSearchFilter = useCallback((search: string) => {
    setFilters((prev) => ({ ...prev, search }));
    setPage(1);
  }, []);

  const setEnableFilter = useCallback((enable: '' | 'Yes' | 'No') => {
    setFilters((prev) => ({ ...prev, enable }));
    setPage(1);
  }, []);

  const clearFilters = useCallback(() => {
    setFilters({ stationId: '', search: '', enable: '' });
    setPage(1);
  }, []);

  const handleLimitChange = useCallback((newLimit: number) => {
    setLimit(newLimit);
    setPage(1);
  }, []);

  const handleSort = useCallback((field: FarmerSortField) => {
    setSortBy((prev) => {
      if (prev === field) {
        setSortOrder((o) => (o === 'DESC' ? 'ASC' : 'DESC'));
        return prev;
      }
      setSortOrder('ASC');
      return field;
    });
    setPage(1);
  }, []);

  const handleCreate = useCallback(
    async (input: FarmerInput) => {
      const res = await createFarmer(input);
      setStatusMessage(res.message);
      await loadFarmers();
    },
    [loadFarmers]
  );

  const handleUpdate = useCallback(
    async (id: number, input: FarmerInput) => {
      const res = await updateFarmer(id, input);
      setStatusMessage(res.message);
      await loadFarmers();
    },
    [loadFarmers]
  );

  const handleDelete = useCallback(
    async (id: number) => {
      const res = await deleteFarmer(id);
      setStatusMessage(res.message);
      await loadFarmers();
    },
    [loadFarmers]
  );

  const handleToggleEnable = useCallback(
    async (farmer: Farmer) => {
      const nextEnable = farmer.enable === 'Yes' ? 'No' : 'Yes';
      await updateFarmer(farmer.id, {
        stationId: farmer.stationId,
        farmerCode: farmer.farmerCode,
        farmerName: farmer.farmerName,
        mobileNumber: farmer.mobileNumber,
        enable: nextEnable,
      });
      setStatusMessage(`Updated ${farmer.farmerName} (${farmer.farmerCode}) to Enable: ${nextEnable}`);
      await loadFarmers();
    },
    [loadFarmers]
  );

  const handleImport = useCallback(
    async (items: FarmerInput[]): Promise<BulkImportSummary> => {
      const res = await importFarmers(items);
      setStatusMessage(res.message);
      setPage(1);
      await loadFarmers();
      return res.data;
    },
    [loadFarmers]
  );

  const handleExportCsv = useCallback(() => {
    const url = buildFarmersExportUrl(filters, sortBy, sortOrder);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'farmers_export.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [filters, sortBy, sortOrder]);

  return {
    farmers,
    pagination,
    stations,
    filters,
    page,
    limit,
    sortBy,
    sortOrder,
    isLoading,
    error,
    statusMessage,
    setStatusMessage,
    setPage,
    setStationFilter,
    setSearchFilter,
    setEnableFilter,
    clearFilters,
    handleLimitChange,
    handleSort,
    loadFarmers,
    handleCreate,
    handleUpdate,
    handleDelete,
    handleToggleEnable,
    handleImport,
    handleExportCsv,
  };
}
