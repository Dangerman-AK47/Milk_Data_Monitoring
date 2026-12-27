export type ShiftValue = 'M' | 'E';
export type AnimalValue = 'C' | 'B' | 'M' | 'A';
export type FEntryValue = 'A' | 'M';
export type SortOrder = 'ASC' | 'DESC';

export interface MilkRecord {
  id: number;
  SRNO: number;
  IDNO: number;
  TIME: string;
  SHIFT: ShiftValue;
  Animal: AnimalValue;
  RecordType: number;
  FatVal: number;
  FEntry: FEntryValue;
  SnfVal: number;
  ClrVal: number;
  Water: number;
  Ltr: number;
  Rate: number;
  Rs: number;
  Protine: number;
  Lacto: number;
  StationID: string;
  receivedAt: string;
}

export type SortableField =
  | 'id'
  | 'receivedAt'
  | 'SRNO'
  | 'IDNO'
  | 'TIME'
  | 'SHIFT'
  | 'Animal'
  | 'RecordType'
  | 'FatVal'
  | 'FEntry'
  | 'SnfVal'
  | 'ClrVal'
  | 'Water'
  | 'Ltr'
  | 'Rate'
  | 'Rs'
  | 'Protine'
  | 'Lacto'
  | 'StationID';

export interface RecordsSummary {
  totalRecords: number;
  morningRecords: number;
  eveningRecords: number;
  activeStations: number;
  lastReceivedAt: string | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
}

export interface RecordsResponse {
  success: boolean;
  data: MilkRecord[];
  pagination: PaginationMeta;
  summary: RecordsSummary;
}

export interface StationDetail {
  stationId: string;
  recordCount: number;
  lastReceivedAt: string;
}

export interface StationsResponse {
  success: boolean;
  data: {
    stations: string[];
    details: StationDetail[];
  };
}

export interface HealthResponse {
  success: boolean;
  status: 'healthy' | 'degraded';
  timestamp: string;
  uptimeSeconds: number;
  services: {
    api: { status: string };
    database: {
      status: 'connected' | 'disconnected' | 'in-memory';
      provider?: 'mongodb' | 'postgres' | 'memory';
      latencyMs: number;
    };
    realtime: { activeClients: number };
  };
}

export interface ActiveFilters {
  shift: '' | ShiftValue;
  stationId: string;
}

export type RealtimeStatus = 'connected' | 'reconnecting' | 'disconnected';
export type TableDensity = 'comfortable' | 'compact';
