import { describe, expect, it } from 'vitest';
import { validateRecordPayload, validateRecordsQuery } from './records.validation.js';
import type { MilkRecordInput } from './records.types.js';

function createValidPayload(): MilkRecordInput {
  return {
    SRNO: 1001,
    IDNO: 205,
    TIME: '10:35',
    SHIFT: 'M',
    Animal: 'C',
    RecordType: 1,
    FatVal: 4.25,
    FEntry: 'A',
    SnfVal: 8.55,
    ClrVal: 28.5,
    Water: 0,
    Ltr: 12.5,
    Rate: 42.5,
    Rs: 531.25,
    Protine: 3.25,
    Lacto: 4.75,
    StationID: 'STATION_001',
  };
}

describe('validateRecordPayload', () => {
  it('accepts a valid payload and preserves exact field names including Protine', () => {
    const result = validateRecordPayload(createValidPayload());
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data.SRNO).toBe(1001);
      expect(result.data.Protine).toBe(3.25);
      expect(result.data.StationID).toBe('STATION_001');
    }
  });

  it('accepts exact boundary values', () => {
    const boundary: MilkRecordInput = {
      SRNO: 9999,
      IDNO: 1,
      TIME: '23:59',
      SHIFT: 'E',
      Animal: 'B',
      RecordType: 99,
      FatVal: 99.99,
      FEntry: 'M',
      SnfVal: 0,
      ClrVal: 99.99,
      Water: 9999,
      Ltr: 5000.0,
      Rate: 999.99,
      Rs: 99999.99,
      Protine: 99.99,
      Lacto: 0.01,
      StationID: 'A'.repeat(40),
    };
    const result = validateRecordPayload(boundary);
    expect(result.valid).toBe(true);
  });

  it('rejects non-object bodies', () => {
    expect(validateRecordPayload(null).valid).toBe(false);
    expect(validateRecordPayload([]).valid).toBe(false);
    expect(validateRecordPayload('hello').valid).toBe(false);
  });

  it('rejects missing fields with field-specific validation errors', () => {
    const requiredKeys = Object.keys(createValidPayload()) as Array<keyof MilkRecordInput>;
    for (const key of requiredKeys) {
      const payload = { ...createValidPayload() } as Record<string, unknown>;
      delete payload[key];
      const result = validateRecordPayload(payload);
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.some((e) => e.field === key)).toBe(true);
      }
    }
  });

  it('accepts valid date+time formats in TIME as well as HH:MM', () => {
    const validTimes = [
      '00:00',
      '23:59',
      '2026-12-27 10:35',
      '2026-12-27T10:35',
      '27-12-2026 10:35',
      '27/12/2026 10:35',
    ];
    for (const TIME of validTimes) {
      const result = validateRecordPayload({ ...createValidPayload(), TIME });
      expect(result.valid).toBe(true);
    }
  });

  it('rejects invalid TIME formats and invalid calendar dates', () => {
    const invalidTimes = [
      '24:00',
      '10:60',
      '9:30',
      '10:35:00',
      'ab:cd',
      '12-30',
      '',
      '2026-12-27',
      '2026-02-30 10:35',
      '2026-13-01 10:35',
      '2026-12-27 25:00',
    ];
    for (const TIME of invalidTimes) {
      const result = validateRecordPayload({ ...createValidPayload(), TIME });
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.some((e) => e.field === 'TIME')).toBe(true);
      }
    }
  });

  it('rejects invalid SHIFT values', () => {
    for (const SHIFT of ['m', 'e', 'A', 'Morning', 1]) {
      const result = validateRecordPayload({ ...createValidPayload(), SHIFT });
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.some((e) => e.field === 'SHIFT')).toBe(true);
      }
    }
  });

  it('rejects invalid Animal values', () => {
    for (const Animal of ['c', 'D', 'X', 'Cow', 2]) {
      const result = validateRecordPayload({ ...createValidPayload(), Animal });
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.some((e) => e.field === 'Animal')).toBe(true);
      }
    }
  });

  it('rejects invalid FEntry values', () => {
    for (const FEntry of ['a', 'm', 'X', 'Auto', 0]) {
      const result = validateRecordPayload({ ...createValidPayload(), FEntry });
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.some((e) => e.field === 'FEntry')).toBe(true);
      }
    }
  });

  it('rejects out-of-range or non-integer SRNO, IDNO, RecordType, and Water', () => {
    const cases: Array<Record<string, unknown>> = [
      { SRNO: 0 },
      { SRNO: 10000 },
      { SRNO: 10.5 },
      { SRNO: '1001' },
      { IDNO: 0 },
      { IDNO: 10000 },
      { RecordType: -1 },
      { RecordType: 100 },
      { RecordType: 1.2 },
      { Water: -1 },
      { Water: 10000 },
      { Water: 2.5 },
    ];

    for (const patch of cases) {
      const result = validateRecordPayload({ ...createValidPayload(), ...patch });
      expect(result.valid).toBe(false);
    }
  });

  it('rejects decimal values with more than 2 decimal places or exceeding limits', () => {
    const cases: Array<{ patch: Record<string, unknown>; field: string }> = [
      { patch: { FatVal: 4.256 }, field: 'FatVal' },
      { patch: { FatVal: 100.0 }, field: 'FatVal' },
      { patch: { FatVal: -0.01 }, field: 'FatVal' },
      { patch: { SnfVal: 8.555 }, field: 'SnfVal' },
      { patch: { ClrVal: 100.01 }, field: 'ClrVal' },
      { patch: { Ltr: 5000.01 }, field: 'Ltr' },
      { patch: { Ltr: 12.123 }, field: 'Ltr' },
      { patch: { Rate: 1000.0 }, field: 'Rate' },
      { patch: { Rs: 100000.0 }, field: 'Rs' },
      { patch: { Protine: 99.999 }, field: 'Protine' },
      { patch: { Protine: 1e-5 }, field: 'Protine' },
      { patch: { Lacto: 100.0 }, field: 'Lacto' },
    ];

    for (const { patch, field } of cases) {
      const result = validateRecordPayload({ ...createValidPayload(), ...patch });
      expect(result.valid).toBe(false);
      if (!result.valid) {
        expect(result.errors.some((e) => e.field === field)).toBe(true);
      }
    }
  });

  it('rejects StationID longer than 40 characters or blank', () => {
    const tooLong = validateRecordPayload({
      ...createValidPayload(),
      StationID: 'S'.repeat(41),
    });
    expect(tooLong.valid).toBe(false);

    const blank = validateRecordPayload({
      ...createValidPayload(),
      StationID: '   ',
    });
    expect(blank.valid).toBe(false);
  });
});

describe('validateRecordsQuery', () => {
  it('provides clean defaults', () => {
    const result = validateRecordsQuery({});
    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.data).toEqual({
        shift: undefined,
        stationId: undefined,
        page: 1,
        limit: 25,
        sortBy: 'receivedAt',
        sortOrder: 'DESC',
      });
    }
  });

  it('rejects invalid shift, page, limit, sortBy, and sortOrder', () => {
    const invalid = validateRecordsQuery({
      shift: 'X',
      page: '0',
      limit: '500',
      sortBy: 'DROP TABLE records',
      sortOrder: 'SIDEWAYS',
    });
    expect(invalid.valid).toBe(false);
    if (!invalid.valid) {
      expect(invalid.errors.length).toBe(5);
    }
  });
});
