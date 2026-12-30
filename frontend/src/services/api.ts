import type {
  ActiveFilters,
  HealthResponse,
  MilkRecord,
  RecordsResponse,
  SortableField,
  SortOrder,
  StationsResponse,
} from '../types/record';
import type {
  BulkImportSummary,
  Farmer,
  FarmerFilters,
  FarmerInput,
  FarmerSortField,
  FarmersResponse,
} from '../types/farmer';

const rawBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || '';
export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export function buildApiUrl(path: string): string {
  return `${API_BASE_URL}${path}`;
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
    },
    signal,
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string'
        ? payload.message
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export async function fetchRecords(
  params: {
    filters: ActiveFilters;
    page: number;
    limit: number;
    sortBy: SortableField;
    sortOrder: SortOrder;
  },
  signal?: AbortSignal
): Promise<RecordsResponse> {
  const search = new URLSearchParams();
  if (params.filters.shift) {
    search.set('shift', params.filters.shift);
  }
  if (params.filters.stationId.trim()) {
    search.set('stationId', params.filters.stationId.trim());
  }
  search.set('page', String(params.page));
  search.set('limit', String(params.limit));
  search.set('sortBy', params.sortBy);
  search.set('sortOrder', params.sortOrder);

  return fetchJson<RecordsResponse>(buildApiUrl(`/api/v1/records?${search.toString()}`), signal);
}

export async function fetchRecordById(id: number, signal?: AbortSignal): Promise<{ success: boolean; data: MilkRecord }> {
  return fetchJson<{ success: boolean; data: MilkRecord }>(buildApiUrl(`/api/v1/records/${id}`), signal);
}

export async function fetchStations(signal?: AbortSignal): Promise<StationsResponse> {
  return fetchJson<StationsResponse>(buildApiUrl('/api/v1/stations'), signal);
}

export async function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  const response = await fetch(buildApiUrl('/api/v1/health'), {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  const payload = (await response.json().catch(() => null)) as HealthResponse | null;
  if (!payload) {
    throw new Error('Unable to reach health endpoint');
  }
  return payload;
}

async function mutateJson<T>(
  url: string,
  method: 'POST' | 'PUT' | 'DELETE',
  body?: unknown
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (payload && typeof payload === 'object') {
      const errObj = payload as {
        message?: string;
        errors?: Array<{ field?: string; message?: string; row?: number }>;
      };
      if (Array.isArray(errObj.errors) && errObj.errors.length > 0) {
        const first = errObj.errors[0];
        const prefix = first.row !== undefined ? `Row ${first.row}: ` : '';
        throw new Error(`${prefix}${first.message || errObj.message || 'Validation failed'}`);
      }
      if (typeof errObj.message === 'string') {
        throw new Error(errObj.message);
      }
    }
    throw new Error(`Request failed with status ${response.status}`);
  }

  return payload as T;
}

export async function fetchFarmers(
  params: {
    filters: FarmerFilters;
    page: number;
    limit: number;
    sortBy: FarmerSortField;
    sortOrder: SortOrder;
  },
  signal?: AbortSignal
): Promise<FarmersResponse> {
  const search = new URLSearchParams();
  if (params.filters.stationId) {
    search.set('stationId', params.filters.stationId);
  }
  if (params.filters.search.trim()) {
    search.set('search', params.filters.search.trim());
  }
  if (params.filters.enable) {
    search.set('enable', params.filters.enable);
  }
  search.set('page', String(params.page));
  search.set('limit', String(params.limit));
  search.set('sortBy', params.sortBy);
  search.set('sortOrder', params.sortOrder);

  return fetchJson<FarmersResponse>(buildApiUrl(`/api/v1/farmers?${search.toString()}`), signal);
}

export async function createFarmer(
  input: FarmerInput
): Promise<{ success: boolean; message: string; data: Farmer }> {
  return mutateJson(buildApiUrl('/api/v1/farmers'), 'POST', input);
}

export async function updateFarmer(
  id: number,
  input: FarmerInput
): Promise<{ success: boolean; message: string; data: Farmer }> {
  return mutateJson(buildApiUrl(`/api/v1/farmers/${id}`), 'PUT', input);
}

export async function deleteFarmer(id: number): Promise<{ success: boolean; message: string }> {
  return mutateJson(buildApiUrl(`/api/v1/farmers/${id}`), 'DELETE');
}

export async function importFarmers(
  farmers: FarmerInput[]
): Promise<{ success: boolean; message: string; data: BulkImportSummary }> {
  return mutateJson(buildApiUrl('/api/v1/farmers/import'), 'POST', { farmers });
}

export function buildFarmersExportUrl(
  filters: FarmerFilters,
  sortBy: FarmerSortField,
  sortOrder: SortOrder
): string {
  const search = new URLSearchParams();
  if (filters.stationId) {
    search.set('stationId', filters.stationId);
  }
  if (filters.search.trim()) {
    search.set('search', filters.search.trim());
  }
  if (filters.enable) {
    search.set('enable', filters.enable);
  }
  search.set('sortBy', sortBy);
  search.set('sortOrder', sortOrder);

  return buildApiUrl(`/api/v1/farmers/export?${search.toString()}`);
}
