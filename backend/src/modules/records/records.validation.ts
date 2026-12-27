import type {
  AnimalValue,
  FEntryValue,
  MilkRecordInput,
  RecordsQuery,
  ShiftValue,
  SortableField,
  SortOrder,
} from './records.types.js';

export interface FieldValidationError {
  field: string;
  message: string;
}

export type ValidationResult<T> =
  | { valid: true; data: T }
  | { valid: false; errors: FieldValidationError[] };

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;
const ISO_DATETIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)$/;
const DMY_DATETIME_REGEX = /^(\d{2})[-/](\d{2})[-/](\d{4})[T ]([01]\d|2[0-3]):([0-5]\d)$/;
const VALID_SHIFTS = new Set<ShiftValue>(['M', 'E']);
const VALID_ANIMALS = new Set<AnimalValue>(['C', 'B', 'M', 'A']);
const VALID_FENTRY = new Set<FEntryValue>(['A', 'M']);

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return (
    d.getUTCFullYear() === year &&
    d.getUTCMonth() === month - 1 &&
    d.getUTCDate() === day
  );
}

function isValidTimeOrDateTime(value: string): boolean {
  if (TIME_24H_REGEX.test(value)) return true;

  const isoMatch = ISO_DATETIME_REGEX.exec(value);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return isValidCalendarDate(year, month, day);
  }

  const dmyMatch = DMY_DATETIME_REGEX.exec(value);
  if (dmyMatch) {
    const day = Number(dmyMatch[1]);
    const month = Number(dmyMatch[2]);
    const year = Number(dmyMatch[3]);
    return isValidCalendarDate(year, month, day);
  }

  return false;
}

const REQUIRED_FIELDS: (keyof MilkRecordInput)[] = [
  'SRNO',
  'IDNO',
  'TIME',
  'SHIFT',
  'Animal',
  'RecordType',
  'FatVal',
  'FEntry',
  'SnfVal',
  'ClrVal',
  'Water',
  'Ltr',
  'Rate',
  'Rs',
  'Protine',
  'Lacto',
  'StationID',
];

const SORTABLE_FIELDS = new Set<SortableField>([
  'id',
  'receivedAt',
  ...REQUIRED_FIELDS,
]);

function hasAtMostTwoDecimals(value: number): boolean {
  if (value === 0) return true;
  if (Math.abs(value) < 0.01) return false;

  const str = String(value);
  if (!str.includes('e') && !str.includes('E')) {
    const dotIndex = str.indexOf('.');
    if (dotIndex !== -1 && str.length - dotIndex - 1 > 2) {
      return false;
    }
    return true;
  }

  return Math.abs(value * 100 - Math.round(value * 100)) < 1e-9;
}

function validateIntegerField(
  payload: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  errors: FieldValidationError[]
): number | undefined {
  const value = payload[field];
  if (value === undefined || value === null) {
    errors.push({ field, message: `${field} is required` });
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isInteger(value)) {
    errors.push({ field, message: `${field} must be an integer between ${min} and ${max}` });
    return undefined;
  }
  if (value < min || value > max) {
    errors.push({ field, message: `${field} must be between ${min} and ${max}` });
    return undefined;
  }
  return value;
}

function validateDecimalField(
  payload: Record<string, unknown>,
  field: string,
  min: number,
  max: number,
  errors: FieldValidationError[]
): number | undefined {
  const value = payload[field];
  if (value === undefined || value === null) {
    errors.push({ field, message: `${field} is required` });
    return undefined;
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push({ field, message: `${field} must be a valid decimal number between ${min.toFixed(2)} and ${max.toFixed(2)}` });
    return undefined;
  }
  if (value < min || value > max) {
    errors.push({ field, message: `${field} must be between ${min.toFixed(2)} and ${max.toFixed(2)}` });
    return undefined;
  }
  if (!hasAtMostTwoDecimals(value)) {
    errors.push({ field, message: `${field} must have at most 2 decimal places` });
    return undefined;
  }
  return Number(value.toFixed(2));
}

export function validateRecordPayload(body: unknown): ValidationResult<MilkRecordInput> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      valid: false,
      errors: [{ field: 'body', message: 'Request body must be a JSON object' }],
    };
  }

  const payload = body as Record<string, unknown>;
  const errors: FieldValidationError[] = [];

  const SRNO = validateIntegerField(payload, 'SRNO', 1, 9999, errors);
  const IDNO = validateIntegerField(payload, 'IDNO', 1, 9999, errors);

  let TIME: string | undefined;
  if (payload.TIME === undefined || payload.TIME === null) {
    errors.push({ field: 'TIME', message: 'TIME is required' });
  } else if (typeof payload.TIME !== 'string' || !isValidTimeOrDateTime(payload.TIME.trim())) {
    errors.push({
      field: 'TIME',
      message: 'TIME must be a valid 24-hour HH:MM or YYYY-MM-DD HH:MM (or DD-MM-YYYY HH:MM) string',
    });
  } else {
    TIME = payload.TIME.trim();
  }

  let SHIFT: ShiftValue | undefined;
  if (payload.SHIFT === undefined || payload.SHIFT === null) {
    errors.push({ field: 'SHIFT', message: 'SHIFT is required' });
  } else if (typeof payload.SHIFT !== 'string' || !VALID_SHIFTS.has(payload.SHIFT as ShiftValue)) {
    errors.push({ field: 'SHIFT', message: 'SHIFT must be either "M" or "E"' });
  } else {
    SHIFT = payload.SHIFT as ShiftValue;
  }

  let Animal: AnimalValue | undefined;
  if (payload.Animal === undefined || payload.Animal === null) {
    errors.push({ field: 'Animal', message: 'Animal is required' });
  } else if (typeof payload.Animal !== 'string' || !VALID_ANIMALS.has(payload.Animal as AnimalValue)) {
    errors.push({ field: 'Animal', message: 'Animal must be one of "C", "B", "M", or "A"' });
  } else {
    Animal = payload.Animal as AnimalValue;
  }

  const RecordType = validateIntegerField(payload, 'RecordType', 0, 99, errors);
  const FatVal = validateDecimalField(payload, 'FatVal', 0, 99.99, errors);

  let FEntry: FEntryValue | undefined;
  if (payload.FEntry === undefined || payload.FEntry === null) {
    errors.push({ field: 'FEntry', message: 'FEntry is required' });
  } else if (typeof payload.FEntry !== 'string' || !VALID_FENTRY.has(payload.FEntry as FEntryValue)) {
    errors.push({ field: 'FEntry', message: 'FEntry must be either "A" or "M"' });
  } else {
    FEntry = payload.FEntry as FEntryValue;
  }

  const SnfVal = validateDecimalField(payload, 'SnfVal', 0, 99.99, errors);
  const ClrVal = validateDecimalField(payload, 'ClrVal', 0, 99.99, errors);
  const Water = validateIntegerField(payload, 'Water', 0, 9999, errors);
  const Ltr = validateDecimalField(payload, 'Ltr', 0, 5000.00, errors);
  const Rate = validateDecimalField(payload, 'Rate', 0, 999.99, errors);
  const Rs = validateDecimalField(payload, 'Rs', 0, 99999.99, errors);
  const Protine = validateDecimalField(payload, 'Protine', 0, 99.99, errors);
  const Lacto = validateDecimalField(payload, 'Lacto', 0, 99.99, errors);

  let StationID: string | undefined;
  if (payload.StationID === undefined || payload.StationID === null) {
    errors.push({ field: 'StationID', message: 'StationID is required' });
  } else if (typeof payload.StationID !== 'string') {
    errors.push({ field: 'StationID', message: 'StationID must be a string' });
  } else {
    const trimmed = payload.StationID.trim();
    if (trimmed.length === 0) {
      errors.push({ field: 'StationID', message: 'StationID cannot be empty' });
    } else if (payload.StationID.length > 40) {
      errors.push({ field: 'StationID', message: 'StationID must not exceed 40 characters' });
    } else {
      StationID = trimmed;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      SRNO: SRNO!,
      IDNO: IDNO!,
      TIME: TIME!,
      SHIFT: SHIFT!,
      Animal: Animal!,
      RecordType: RecordType!,
      FatVal: FatVal!,
      FEntry: FEntry!,
      SnfVal: SnfVal!,
      ClrVal: ClrVal!,
      Water: Water!,
      Ltr: Ltr!,
      Rate: Rate!,
      Rs: Rs!,
      Protine: Protine!,
      Lacto: Lacto!,
      StationID: StationID!,
    },
  };
}

export function validateRecordsQuery(query: Record<string, unknown>): ValidationResult<RecordsQuery> {
  const errors: FieldValidationError[] = [];

  let shift: ShiftValue | undefined;
  if (query.shift !== undefined && query.shift !== '') {
    if (typeof query.shift !== 'string' || !VALID_SHIFTS.has(query.shift as ShiftValue)) {
      errors.push({ field: 'shift', message: 'shift must be "M" or "E"' });
    } else {
      shift = query.shift as ShiftValue;
    }
  }

  let stationId: string | undefined;
  if (query.stationId !== undefined && query.stationId !== '') {
    if (typeof query.stationId !== 'string') {
      errors.push({ field: 'stationId', message: 'stationId must be a string' });
    } else if (query.stationId.length > 40) {
      errors.push({ field: 'stationId', message: 'stationId must not exceed 40 characters' });
    } else {
      const trimmed = query.stationId.trim();
      if (trimmed.length > 0) {
        stationId = trimmed;
      }
    }
  }

  let page = 1;
  if (query.page !== undefined && query.page !== '') {
    const rawPage = String(query.page);
    if (!/^\d+$/.test(rawPage)) {
      errors.push({ field: 'page', message: 'page must be a positive integer' });
    } else {
      const parsed = Number.parseInt(rawPage, 10);
      if (parsed < 1) {
        errors.push({ field: 'page', message: 'page must be at least 1' });
      } else {
        page = parsed;
      }
    }
  }

  let limit = 25;
  if (query.limit !== undefined && query.limit !== '') {
    const rawLimit = String(query.limit);
    if (!/^\d+$/.test(rawLimit)) {
      errors.push({ field: 'limit', message: 'limit must be an integer between 1 and 200' });
    } else {
      const parsed = Number.parseInt(rawLimit, 10);
      if (parsed < 1 || parsed > 200) {
        errors.push({ field: 'limit', message: 'limit must be between 1 and 200' });
      } else {
        limit = parsed;
      }
    }
  }

  let sortBy: SortableField = 'receivedAt';
  if (query.sortBy !== undefined && query.sortBy !== '') {
    if (typeof query.sortBy !== 'string' || !SORTABLE_FIELDS.has(query.sortBy as SortableField)) {
      errors.push({ field: 'sortBy', message: 'sortBy is not a valid sortable column' });
    } else {
      sortBy = query.sortBy as SortableField;
    }
  }

  let sortOrder: SortOrder = 'DESC';
  if (query.sortOrder !== undefined && query.sortOrder !== '') {
    const upper = typeof query.sortOrder === 'string' ? query.sortOrder.toUpperCase() : '';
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
      shift,
      stationId,
      page,
      limit,
      sortBy,
      sortOrder,
    },
  };
}
