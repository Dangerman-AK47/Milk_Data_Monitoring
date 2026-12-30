import type {
  EnableStatus,
  FarmerInput,
  FarmerSortField,
  FarmersQuery,
  SortOrder,
} from './farmers.types.js';

export interface FarmerValidationError {
  field: string;
  message: string;
  row?: number;
}

export type FarmerValidationResult<T> =
  | { valid: true; data: T }
  | { valid: false; errors: FarmerValidationError[] };

const SORTABLE_FIELDS = new Set<FarmerSortField>([
  'id',
  'stationId',
  'farmerCode',
  'farmerName',
  'mobileNumber',
  'enable',
  'updatedAt',
]);

const MOBILE_REGEX = /^[+\d\s()-]{7,20}$/;

function normalizeEnable(raw: unknown): EnableStatus | null {
  if (raw === undefined || raw === null || raw === '') return 'Yes';
  if (typeof raw === 'boolean') return raw ? 'Yes' : 'No';
  if (typeof raw === 'number') {
    if (raw === 1) return 'Yes';
    if (raw === 0) return 'No';
    return null;
  }
  if (typeof raw === 'string') {
    const val = raw.trim().toLowerCase();
    if (val === 'yes' || val === 'y' || val === 'true' || val === '1' || val === 'active' || val === 'enabled') {
      return 'Yes';
    }
    if (val === 'no' || val === 'n' || val === 'false' || val === '0' || val === 'inactive' || val === 'disabled') {
      return 'No';
    }
  }
  return null;
}

export function validateFarmerPayload(
  body: unknown,
  rowIndex?: number
): FarmerValidationResult<FarmerInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      errors: [{ field: 'body', message: 'Farmer record must be an object', ...(rowIndex !== undefined ? { row: rowIndex } : {}) }],
    };
  }

  const payload = body as Record<string, unknown>;
  const errors: FarmerValidationError[] = [];

  const pushError = (field: string, message: string) => {
    errors.push({
      field,
      message,
      ...(rowIndex !== undefined ? { row: rowIndex } : {}),
    });
  };

  let stationId = '';
  const rawStation = payload.stationId;
  if (rawStation === undefined || rawStation === null || String(rawStation).trim() === '') {
    pushError('stationId', 'Station ID is required');
  } else {
    const trimmed = String(rawStation).trim();
    if (trimmed.length > 40) {
      pushError('stationId', 'Station ID must not exceed 40 characters');
    } else {
      stationId = trimmed;
    }
  }

  let farmerCode = '';
  const rawCode = payload.farmerCode;
  if (rawCode === undefined || rawCode === null || String(rawCode).trim() === '') {
    pushError('farmerCode', 'Farmer Code is required');
  } else {
    const trimmed = String(rawCode).trim();
    if (trimmed.length > 20) {
      pushError('farmerCode', 'Farmer Code must not exceed 20 characters');
    } else {
      farmerCode = trimmed;
    }
  }

  let farmerName = '';
  const rawName = payload.farmerName;
  if (rawName === undefined || rawName === null || String(rawName).trim() === '') {
    pushError('farmerName', 'Farmer Name is required');
  } else {
    const trimmed = String(rawName).trim();
    if (trimmed.length > 100) {
      pushError('farmerName', 'Farmer Name must not exceed 100 characters');
    } else {
      farmerName = trimmed;
    }
  }

  let mobileNumber = '';
  const rawMobile = payload.mobileNumber;
  if (rawMobile !== undefined && rawMobile !== null && String(rawMobile).trim() !== '') {
    const trimmed = String(rawMobile).trim();
    if (!MOBILE_REGEX.test(trimmed)) {
      pushError('mobileNumber', 'Mobile Number must be 7-20 valid phone characters');
    } else {
      mobileNumber = trimmed;
    }
  }

  const normalizedEnable = normalizeEnable(payload.enable);
  if (!normalizedEnable) {
    pushError('enable', 'Enable must be "Yes" or "No"');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      stationId,
      farmerCode,
      farmerName,
      mobileNumber,
      enable: normalizedEnable!,
    },
  };
}

export function validateFarmersImportPayload(body: unknown): FarmerValidationResult<FarmerInput[]> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      errors: [{ field: 'body', message: 'Request body must be a JSON object with a farmers array' }],
    };
  }

  const rawFarmers = (body as Record<string, unknown>).farmers;
  if (!Array.isArray(rawFarmers) || rawFarmers.length === 0) {
    return {
      valid: false,
      errors: [{ field: 'farmers', message: 'Provide at least 1 farmer record to import' }],
    };
  }

  if (rawFarmers.length > 5000) {
    return {
      valid: false,
      errors: [{ field: 'farmers', message: 'Maximum 5000 records allowed per import batch' }],
    };
  }

  const validRows: FarmerInput[] = [];
  const errors: FarmerValidationError[] = [];

  for (let i = 0; i < rawFarmers.length; i++) {
    const result = validateFarmerPayload(rawFarmers[i], i + 1);
    if (!result.valid) {
      errors.push(...result.errors);
      if (errors.length >= 25) break;
    } else {
      validRows.push(result.data);
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return { valid: true, data: validRows };
}

export function validateFarmersQuery(query: Record<string, unknown>): FarmerValidationResult<FarmersQuery> {
  const errors: FarmerValidationError[] = [];

  let stationId: string | undefined;
  if (query.stationId !== undefined && query.stationId !== '') {
    const trimmed = String(query.stationId).trim();
    if (trimmed.length > 40) {
      errors.push({ field: 'stationId', message: 'stationId must not exceed 40 characters' });
    } else if (trimmed.length > 0) {
      stationId = trimmed;
    }
  }

  let search: string | undefined;
  if (query.search !== undefined && query.search !== '') {
    const trimmed = String(query.search).trim();
    if (trimmed.length > 100) {
      errors.push({ field: 'search', message: 'search must not exceed 100 characters' });
    } else if (trimmed.length > 0) {
      search = trimmed;
    }
  }

  let enable: EnableStatus | undefined;
  if (query.enable !== undefined && query.enable !== '') {
    const val = String(query.enable).trim();
    if (val !== 'Yes' && val !== 'No') {
      errors.push({ field: 'enable', message: 'enable must be "Yes" or "No"' });
    } else {
      enable = val;
    }
  }

  let page = 1;
  if (query.page !== undefined && query.page !== '') {
    const raw = String(query.page);
    if (!/^\d+$/.test(raw) || Number.parseInt(raw, 10) < 1) {
      errors.push({ field: 'page', message: 'page must be a positive integer' });
    } else {
      page = Number.parseInt(raw, 10);
    }
  }

  let limit = 25;
  if (query.limit !== undefined && query.limit !== '') {
    const raw = String(query.limit);
    const parsed = Number.parseInt(raw, 10);
    if (!/^\d+$/.test(raw) || parsed < 1 || parsed > 200) {
      errors.push({ field: 'limit', message: 'limit must be an integer between 1 and 200' });
    } else {
      limit = parsed;
    }
  }

  let sortBy: FarmerSortField = 'id';
  if (query.sortBy !== undefined && query.sortBy !== '') {
    const candidate = String(query.sortBy) as FarmerSortField;
    if (!SORTABLE_FIELDS.has(candidate)) {
      errors.push({ field: 'sortBy', message: 'Invalid sortBy field' });
    } else {
      sortBy = candidate;
    }
  }

  let sortOrder: SortOrder = 'DESC';
  if (query.sortOrder !== undefined && query.sortOrder !== '') {
    const upper = String(query.sortOrder).toUpperCase();
    if (upper !== 'ASC' && upper !== 'DESC') {
      errors.push({ field: 'sortOrder', message: 'sortOrder must be ASC or DESC' });
    } else {
      sortOrder = upper as SortOrder;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      stationId,
      search,
      enable,
      page,
      limit,
      sortBy,
      sortOrder,
    },
  };
}
