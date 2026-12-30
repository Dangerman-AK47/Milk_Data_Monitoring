export type EnableStatus = 'Yes' | 'No';

export interface FarmerInput {
  stationId: string;
  farmerCode: string;
  farmerName: string;
  mobileNumber: string;
  enable: EnableStatus;
}

export interface Farmer extends FarmerInput {
  id: number;
  createdAt: string;
  updatedAt: string;
}

export type FarmerSortField =
  | 'id'
  | 'stationId'
  | 'farmerCode'
  | 'farmerName'
  | 'mobileNumber'
  | 'enable'
  | 'updatedAt';

export type SortOrder = 'ASC' | 'DESC';

export interface FarmerFilters {
  stationId: string;
  search: string;
  enable: '' | EnableStatus;
}

export interface FarmersResponse {
  success: boolean;
  data: Farmer[];
  pagination: {
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
  };
  stations: string[];
}

export interface BulkImportSummary {
  importedCount: number;
  createdCount: number;
  updatedCount: number;
}
