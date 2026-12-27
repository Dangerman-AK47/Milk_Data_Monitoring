export type ShiftValue = 'M' | 'E';
export type AnimalValue = 'C' | 'B' | 'M' | 'A';
export type FEntryValue = 'A' | 'M';

export interface MilkRecordInput {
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
}

export interface MilkRecord extends MilkRecordInput {
  id: number;
  receivedAt: string;
}

export type SortOrder = 'ASC' | 'DESC';

export type SortableField =
  | 'id'
  | 'receivedAt'
  | keyof MilkRecordInput;

export interface RecordsQuery {
  shift?: ShiftValue;
  stationId?: string;
  page: number;
  limit: number;
  sortBy: SortableField;
  sortOrder: SortOrder;
}

export interface RecordsSummary {
  totalRecords: number;
  morningRecords: number;
  eveningRecords: number;
  activeStations: number;
  lastReceivedAt: string | null;
}

export interface PaginatedRecordsResult {
  records: MilkRecord[];
  pagination: {
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
  };
  summary: RecordsSummary;
}
