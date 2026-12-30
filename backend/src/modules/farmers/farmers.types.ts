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

export interface FarmersQuery {
  stationId?: string;
  search?: string;
  enable?: EnableStatus;
  page: number;
  limit: number;
  sortBy: FarmerSortField;
  sortOrder: SortOrder;
}

export interface PaginatedFarmersResult {
  farmers: Farmer[];
  pagination: {
    page: number;
    limit: number;
    totalRecords: number;
    totalPages: number;
  };
  stations: string[];
}

export interface BulkImportResult {
  importedCount: number;
  createdCount: number;
  updatedCount: number;
}
