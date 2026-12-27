import type pg from 'pg';
import type {
  MilkRecord,
  MilkRecordInput,
  PaginatedRecordsResult,
  RecordsQuery,
  SortableField,
} from './records.types.js';

interface RecordRow {
  id: string | number;
  srno: number;
  idno: number;
  time: string;
  shift: 'M' | 'E';
  animal: 'C' | 'B' | 'M' | 'A';
  record_type: number;
  fat_val: string | number;
  f_entry: 'A' | 'M';
  snf_val: string | number;
  clr_val: string | number;
  water: number;
  ltr: string | number;
  rate: string | number;
  rs: string | number;
  protine: string | number;
  lacto: string | number;
  station_id: string;
  received_at: Date | string;
}

interface SummaryRow {
  total_records: number;
  morning_records: number;
  evening_records: number;
  active_stations: number;
  last_received_at: Date | string | null;
}

export interface StationSummary {
  stationId: string;
  recordCount: number;
  lastReceivedAt: string;
}

export interface IRecordsRepository {
  insert(input: MilkRecordInput): Promise<MilkRecord>;
  findById(id: number): Promise<MilkRecord | null>;
  findMany(query: RecordsQuery): Promise<PaginatedRecordsResult>;
  listStations(): Promise<StationSummary[]>;
}

const SORT_COLUMN_MAP: Record<SortableField, string> = {
  id: 'id',
  receivedAt: 'received_at',
  SRNO: 'srno',
  IDNO: 'idno',
  TIME: 'time',
  SHIFT: 'shift',
  Animal: 'animal',
  RecordType: 'record_type',
  FatVal: 'fat_val',
  FEntry: 'f_entry',
  SnfVal: 'snf_val',
  ClrVal: 'clr_val',
  Water: 'water',
  Ltr: 'ltr',
  Rate: 'rate',
  Rs: 'rs',
  Protine: 'protine',
  Lacto: 'lacto',
  StationID: 'station_id',
};

function mapRowToRecord(row: RecordRow): MilkRecord {
  return {
    id: Number(row.id),
    SRNO: Number(row.srno),
    IDNO: Number(row.idno),
    TIME: row.time,
    SHIFT: row.shift,
    Animal: row.animal,
    RecordType: Number(row.record_type),
    FatVal: Number(row.fat_val),
    FEntry: row.f_entry,
    SnfVal: Number(row.snf_val),
    ClrVal: Number(row.clr_val),
    Water: Number(row.water),
    Ltr: Number(row.ltr),
    Rate: Number(row.rate),
    Rs: Number(row.rs),
    Protine: Number(row.protine),
    Lacto: Number(row.lacto),
    StationID: row.station_id,
    receivedAt:
      row.received_at instanceof Date
        ? row.received_at.toISOString()
        : new Date(row.received_at).toISOString(),
  };
}

function escapeLikePattern(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

export class RecordsRepository implements IRecordsRepository {
  constructor(private readonly pool: pg.Pool) {}

  async insert(input: MilkRecordInput): Promise<MilkRecord> {
    const sql = `
      INSERT INTO records (
        srno, idno, time, shift, animal, record_type,
        fat_val, f_entry, snf_val, clr_val, water,
        ltr, rate, rs, protine, lacto, station_id
      )
      VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10, $11,
        $12, $13, $14, $15, $16, $17
      )
      RETURNING
        id, srno, idno, time, shift, animal, record_type,
        fat_val, f_entry, snf_val, clr_val, water,
        ltr, rate, rs, protine, lacto, station_id, received_at
    `;

    const params = [
      input.SRNO,
      input.IDNO,
      input.TIME,
      input.SHIFT,
      input.Animal,
      input.RecordType,
      input.FatVal,
      input.FEntry,
      input.SnfVal,
      input.ClrVal,
      input.Water,
      input.Ltr,
      input.Rate,
      input.Rs,
      input.Protine,
      input.Lacto,
      input.StationID,
    ];

    const result = await this.pool.query<RecordRow>(sql, params);
    return mapRowToRecord(result.rows[0]);
  }

  async findById(id: number): Promise<MilkRecord | null> {
    const sql = `
      SELECT
        id, srno, idno, time, shift, animal, record_type,
        fat_val, f_entry, snf_val, clr_val, water,
        ltr, rate, rs, protine, lacto, station_id, received_at
      FROM records
      WHERE id = $1
    `;
    const result = await this.pool.query<RecordRow>(sql, [id]);
    if (result.rows.length === 0) return null;
    return mapRowToRecord(result.rows[0]);
  }

  async findMany(query: RecordsQuery): Promise<PaginatedRecordsResult> {
    const conditions: string[] = [];
    const filterParams: unknown[] = [];

    if (query.shift) {
      filterParams.push(query.shift);
      conditions.push(`shift = $${filterParams.length}`);
    }

    if (query.stationId) {
      filterParams.push(`%${escapeLikePattern(query.stationId)}%`);
      conditions.push(`station_id ILIKE $${filterParams.length} ESCAPE '\\'`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortColumn = SORT_COLUMN_MAP[query.sortBy] ?? 'received_at';
    const sortOrder = query.sortOrder === 'ASC' ? 'ASC' : 'DESC';
    const secondaryOrder = sortColumn === 'id' ? '' : `, id ${sortOrder}`;

    const offset = (query.page - 1) * query.limit;
    const dataParams = [...filterParams, query.limit, offset];
    const limitParamIndex = filterParams.length + 1;
    const offsetParamIndex = filterParams.length + 2;

    const dataSql = `
      SELECT
        id, srno, idno, time, shift, animal, record_type,
        fat_val, f_entry, snf_val, clr_val, water,
        ltr, rate, rs, protine, lacto, station_id, received_at
      FROM records
      ${whereClause}
      ORDER BY ${sortColumn} ${sortOrder}${secondaryOrder}
      LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}
    `;

    const summarySql = `
      SELECT
        COUNT(*)::int AS total_records,
        COUNT(*) FILTER (WHERE shift = 'M')::int AS morning_records,
        COUNT(*) FILTER (WHERE shift = 'E')::int AS evening_records,
        COUNT(DISTINCT station_id)::int AS active_stations,
        MAX(received_at) AS last_received_at
      FROM records
      ${whereClause}
    `;

    const [dataResult, summaryResult] = await Promise.all([
      this.pool.query<RecordRow>(dataSql, dataParams),
      this.pool.query<SummaryRow>(summarySql, filterParams),
    ]);

    const summaryRow = summaryResult.rows[0] ?? {
      total_records: 0,
      morning_records: 0,
      evening_records: 0,
      active_stations: 0,
      last_received_at: null,
    };

    const totalRecords = Number(summaryRow.total_records);
    const totalPages = Math.max(1, Math.ceil(totalRecords / query.limit));

    return {
      records: dataResult.rows.map(mapRowToRecord),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalRecords,
        totalPages,
      },
      summary: {
        totalRecords,
        morningRecords: Number(summaryRow.morning_records),
        eveningRecords: Number(summaryRow.evening_records),
        activeStations: Number(summaryRow.active_stations),
        lastReceivedAt: summaryRow.last_received_at
          ? new Date(summaryRow.last_received_at).toISOString()
          : null,
      },
    };
  }

  async listStations(): Promise<StationSummary[]> {
    const sql = `
      SELECT
        station_id,
        COUNT(*)::int AS record_count,
        MAX(received_at) AS last_received_at
      FROM records
      GROUP BY station_id
      ORDER BY station_id ASC
    `;

    const result = await this.pool.query<{
      station_id: string;
      record_count: number;
      last_received_at: Date | string;
    }>(sql);

    return result.rows.map((row) => ({
      stationId: row.station_id,
      recordCount: Number(row.record_count),
      lastReceivedAt:
        row.last_received_at instanceof Date
          ? row.last_received_at.toISOString()
          : new Date(row.last_received_at).toISOString(),
    }));
  }
}
