import type {
  ActiveFilters,
  HealthResponse,
  MilkRecord,
  RecordsResponse,
  SortableField,
  SortOrder,
  StationsResponse,
} from '../types/record';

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
