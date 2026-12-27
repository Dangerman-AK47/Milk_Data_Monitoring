import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import type pg from 'pg';
import { createApp } from '../../app.js';
import type { AppConfig } from '../../config/env.js';
import type { MilkRecordInput } from './records.types.js';

interface StoredRow {
  id: number;
  srno: number;
  idno: number;
  time: string;
  shift: 'M' | 'E';
  animal: 'C' | 'B' | 'M' | 'A';
  record_type: number;
  fat_val: string;
  f_entry: 'A' | 'M';
  snf_val: string;
  clr_val: string;
  water: number;
  ltr: string;
  rate: string;
  rs: string;
  protine: string;
  lacto: string;
  station_id: string;
  received_at: Date;
}

/**
 * In-memory PostgreSQL Pool test double supporting parameterized queries,
 * filtering, sorting, pagination, summary aggregation, stations listing,
 * health checks, and simulated database failures.
 */
class FakePgPool {
  public rows: StoredRow[] = [];
  private nextId = 1;
  private tick = 0;
  public failNextQuery = false;

  async query<T = unknown>(sql: string, params: unknown[] = []): Promise<{ rows: T[] }> {
    if (this.failNextQuery) {
      this.failNextQuery = false;
      throw new Error('Simulated PostgreSQL connection failure: password=secret_internal');
    }

    const normalized = sql.replace(/\s+/g, ' ').trim();

    if (normalized === 'SELECT 1') {
      return { rows: [{ '?column?': 1 } as T] };
    }

    if (normalized.startsWith('INSERT INTO records')) {
      const row: StoredRow = {
        id: this.nextId++,
        srno: Number(params[0]),
        idno: Number(params[1]),
        time: String(params[2]),
        shift: params[3] as 'M' | 'E',
        animal: params[4] as 'C' | 'B' | 'M' | 'A',
        record_type: Number(params[5]),
        fat_val: Number(params[6]).toFixed(2),
        f_entry: params[7] as 'A' | 'M',
        snf_val: Number(params[8]).toFixed(2),
        clr_val: Number(params[9]).toFixed(2),
        water: Number(params[10]),
        ltr: Number(params[11]).toFixed(2),
        rate: Number(params[12]).toFixed(2),
        rs: Number(params[13]).toFixed(2),
        protine: Number(params[14]).toFixed(2),
        lacto: Number(params[15]).toFixed(2),
        station_id: String(params[16]),
        received_at: new Date(Date.now() + this.tick++ * 1000),
      };
      this.rows.push(row);
      return { rows: [row as T] };
    }

    if (normalized.includes('FROM records WHERE id = $1')) {
      const id = Number(params[0]);
      const found = this.rows.filter((r) => r.id === id);
      return { rows: found as T[] };
    }

    if (normalized.includes('GROUP BY station_id')) {
      const grouped = new Map<string, { count: number; maxDate: Date }>();
      for (const row of this.rows) {
        const current = grouped.get(row.station_id);
        if (!current) {
          grouped.set(row.station_id, { count: 1, maxDate: row.received_at });
        } else {
          current.count += 1;
          if (row.received_at > current.maxDate) current.maxDate = row.received_at;
        }
      }
      const result = Array.from(grouped.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([station_id, info]) => ({
          station_id,
          record_count: info.count,
          last_received_at: info.maxDate,
        }));
      return { rows: result as T[] };
    }

    // Handle findMany data & summary queries
    const hasShift = normalized.includes('shift = $');
    const hasStation = normalized.includes('station_id ILIKE $');

    let paramIndex = 0;
    const shiftFilter = hasShift ? String(params[paramIndex++]) : undefined;
    const stationLike = hasStation ? String(params[paramIndex++]) : undefined;

    const filtered = this.rows.filter((row) => {
      if (shiftFilter && row.shift !== shiftFilter) return false;
      if (stationLike) {
        const needle = stationLike
          .slice(1, -1)
          .replace(/\\([%_\\])/g, '$1')
          .toLowerCase();
        if (!row.station_id.toLowerCase().includes(needle)) return false;
      }
      return true;
    });

    if (normalized.includes('COUNT(*)::int AS total_records')) {
      const morning = filtered.filter((r) => r.shift === 'M').length;
      const evening = filtered.filter((r) => r.shift === 'E').length;
      const stations = new Set(filtered.map((r) => r.station_id)).size;
      const last = filtered.reduce<Date | null>(
        (max, r) => (!max || r.received_at > max ? r.received_at : max),
        null
      );
      return {
        rows: [
          {
            total_records: filtered.length,
            morning_records: morning,
            evening_records: evening,
            active_stations: stations,
            last_received_at: last,
          } as T,
        ],
      };
    }

    if (normalized.includes('ORDER BY')) {
      const orderMatch = normalized.match(/ORDER BY (\w+) (ASC|DESC)/);
      const col = orderMatch?.[1] ?? 'received_at';
      const dir = orderMatch?.[2] === 'ASC' ? 1 : -1;

      const sorted = [...filtered].sort((a, b) => {
        const va = (a as unknown as Record<string, unknown>)[col];
        const vb = (b as unknown as Record<string, unknown>)[col];
        let cmp = 0;
        if (va instanceof Date && vb instanceof Date) {
          cmp = va.getTime() - vb.getTime();
        } else if (typeof va === 'number' && typeof vb === 'number') {
          cmp = va - vb;
        } else {
          const na = Number(va);
          const nb = Number(vb);
          if (!Number.isNaN(na) && !Number.isNaN(nb) && col !== 'time') {
            cmp = na - nb;
          } else {
            cmp = String(va).localeCompare(String(vb));
          }
        }
        if (cmp !== 0) return cmp * dir;
        return (a.id - b.id) * dir;
      });

      const limit = Number(params[paramIndex++]);
      const offset = Number(params[paramIndex++]);
      return { rows: sorted.slice(offset, offset + limit) as T[] };
    }

    return { rows: [] };
  }
}

function createTestConfig(overrides?: Partial<AppConfig['auth']>): AppConfig {
  return {
    nodeEnv: 'test',
    isProduction: false,
    port: 5000,
    host: '127.0.0.1',
    logLevel: 'error',
    trustProxy: false,
    serveFrontend: false,
    useInMemoryDb: false,
    dbClient: 'postgres',
    corsOrigins: ['http://localhost:5173'],
    mongo: {
      dbName: 'milk_monitoring_test',
    },
    db: {
      host: 'localhost',
      port: 5432,
      database: 'milk_monitoring_test',
      user: 'postgres',
      password: '',
      ssl: false,
      max: 5,
      idleTimeoutMillis: 1000,
      connectionTimeoutMillis: 1000,
    },
    auth: {
      requireApiKey: true,
      apiKeys: ['test-secret-api-key'],
      ...overrides,
    },
    rateLimit: {
      windowMs: 60000,
      ingestMax: 1000,
      readMax: 1000,
    },
  };
}

function sampleRecord(overrides: Partial<MilkRecordInput> = {}): MilkRecordInput {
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
    ...overrides,
  };
}

describe('Milk Data Monitoring API', () => {
  let pool: FakePgPool;
  let app: ReturnType<typeof createApp>['app'];

  beforeEach(() => {
    pool = new FakePgPool();
    ({ app } = createApp({
      config: createTestConfig(),
      pool: pool as unknown as pg.Pool,
    }));
  });

  describe('Authentication & Ingestion (POST /api/v1/records)', () => {
    it('rejects missing or invalid x-api-key when REQUIRE_API_KEY=true', async () => {
      const missingRes = await request(app)
        .post('/api/v1/records')
        .send(sampleRecord());
      expect(missingRes.status).toBe(401);
      expect(missingRes.body.success).toBe(false);

      const wrongRes = await request(app)
        .post('/api/v1/records')
        .set('x-api-key', 'wrong-key')
        .send(sampleRecord());
      expect(wrongRes.status).toBe(403);
      expect(wrongRes.body.success).toBe(false);
    });

    it('allows unauthenticated POST when REQUIRE_API_KEY=false for local development', async () => {
      const devSetup = createApp({
        config: createTestConfig({ requireApiKey: false, apiKeys: [] }),
        pool: pool as unknown as pg.Pool,
      });

      const res = await request(devSetup.app)
        .post('/api/v1/records')
        .send(sampleRecord());
      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('saves a valid record and returns exact contract fields', async () => {
      const res = await request(app)
        .post('/api/v1/records')
        .set('x-api-key', 'test-secret-api-key')
        .send(sampleRecord());

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Record saved successfully');
      expect(res.body.data).toMatchObject(sampleRecord());
      expect(typeof res.body.data.id).toBe('number');
      expect(typeof res.body.data.receivedAt).toBe('string');
      expect(pool.rows).toHaveLength(1);
    });

    it('returns 400 with field errors for invalid payload without saving', async () => {
      const res = await request(app)
        .post('/api/v1/records')
        .set('x-api-key', 'test-secret-api-key')
        .send({
          ...sampleRecord(),
          TIME: '25:99',
          SHIFT: 'Z',
          FatVal: 4.123,
          StationID: 'X'.repeat(45),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(Array.isArray(res.body.errors)).toBe(true);
      expect(pool.rows).toHaveLength(0);
    });

    it('handles database save failures gracefully without leaking internal error details', async () => {
      pool.failNextQuery = true;
      const res = await request(app)
        .post('/api/v1/records')
        .set('x-api-key', 'test-secret-api-key')
        .send(sampleRecord());

      expect(res.status).toBe(500);
      expect(res.body.success).toBe(false);
      expect(JSON.stringify(res.body)).not.toContain('secret_internal');
      expect(JSON.stringify(res.body)).not.toContain('Simulated PostgreSQL');
    });
  });

  describe('Querying, Filtering, Pagination & Stations', () => {
    beforeEach(async () => {
      const seedRecords: MilkRecordInput[] = [
        sampleRecord({ SRNO: 1, SHIFT: 'M', StationID: 'STATION_001' }),
        sampleRecord({ SRNO: 2, SHIFT: 'E', StationID: 'STATION_001' }),
        sampleRecord({ SRNO: 3, SHIFT: 'M', StationID: 'STATION_NORTH_02' }),
        sampleRecord({ SRNO: 4, SHIFT: 'E', StationID: 'STATION_NORTH_02' }),
        sampleRecord({ SRNO: 5, SHIFT: 'M', StationID: 'DAIRY_SOUTH' }),
        sampleRecord({ SRNO: 6, SHIFT: 'E', StationID: 'DAIRY_SOUTH' }),
      ];

      for (const rec of seedRecords) {
        await request(app)
          .post('/api/v1/records')
          .set('x-api-key', 'test-secret-api-key')
          .send(rec);
      }
    });

    it('returns latest received records first by default with accurate summary cards', async () => {
      const res = await request(app).get('/api/v1/records');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(6);
      expect(res.body.data[0].SRNO).toBe(6);
      expect(res.body.data[5].SRNO).toBe(1);
      expect(res.body.summary).toMatchObject({
        totalRecords: 6,
        morningRecords: 3,
        eveningRecords: 3,
        activeStations: 3,
      });
    });

    it('filters by SHIFT=M and SHIFT=E and updates summary cards', async () => {
      const morningRes = await request(app).get('/api/v1/records?shift=M');
      expect(morningRes.status).toBe(200);
      expect(morningRes.body.data).toHaveLength(3);
      expect(morningRes.body.data.every((r: MilkRecordInput) => r.SHIFT === 'M')).toBe(true);
      expect(morningRes.body.summary).toMatchObject({
        totalRecords: 3,
        morningRecords: 3,
        eveningRecords: 0,
        activeStations: 3,
      });

      const eveningRes = await request(app).get('/api/v1/records?shift=E');
      expect(eveningRes.status).toBe(200);
      expect(eveningRes.body.data).toHaveLength(3);
      expect(eveningRes.body.summary).toMatchObject({
        totalRecords: 3,
        morningRecords: 0,
        eveningRecords: 3,
      });
    });

    it('filters by StationID with both exact and partial matching', async () => {
      const exactRes = await request(app).get('/api/v1/records?stationId=STATION_001');
      expect(exactRes.status).toBe(200);
      expect(exactRes.body.data).toHaveLength(2);
      expect(exactRes.body.summary.activeStations).toBe(1);

      const partialRes = await request(app).get('/api/v1/records?stationId=north');
      expect(partialRes.status).toBe(200);
      expect(partialRes.body.data).toHaveLength(2);
      expect(partialRes.body.data[0].StationID).toBe('STATION_NORTH_02');
    });

    it('supports combined SHIFT + StationID filtering', async () => {
      const res = await request(app).get('/api/v1/records?shift=E&stationId=NORTH');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].SRNO).toBe(4);
      expect(res.body.summary).toMatchObject({
        totalRecords: 1,
        morningRecords: 0,
        eveningRecords: 1,
        activeStations: 1,
      });
    });

    it('paginates records accurately', async () => {
      const page1 = await request(app).get('/api/v1/records?page=1&limit=2');
      expect(page1.status).toBe(200);
      expect(page1.body.data).toHaveLength(2);
      expect(page1.body.data.map((r: MilkRecordInput) => r.SRNO)).toEqual([6, 5]);
      expect(page1.body.pagination).toEqual({
        page: 1,
        limit: 2,
        totalRecords: 6,
        totalPages: 3,
      });

      const page2 = await request(app).get('/api/v1/records?page=2&limit=2');
      expect(page2.status).toBe(200);
      expect(page2.body.data.map((r: MilkRecordInput) => r.SRNO)).toEqual([4, 3]);
    });

    it('retrieves single record by ID and returns 404 for unknown ID', async () => {
      const found = await request(app).get('/api/v1/records/1');
      expect(found.status).toBe(200);
      expect(found.body.data.SRNO).toBe(1);

      const missing = await request(app).get('/api/v1/records/9999');
      expect(missing.status).toBe(404);
    });

    it('returns distinct stations from GET /api/v1/stations', async () => {
      const res = await request(app).get('/api/v1/stations');
      expect(res.status).toBe(200);
      expect(res.body.data.stations).toEqual([
        'DAIRY_SOUTH',
        'STATION_001',
        'STATION_NORTH_02',
      ]);
    });

    it('reports API and database health on GET /api/v1/health', async () => {
      const healthy = await request(app).get('/api/v1/health');
      expect(healthy.status).toBe(200);
      expect(healthy.body.status).toBe('healthy');
      expect(healthy.body.services.database.status).toBe('connected');

      pool.failNextQuery = true;
      const degraded = await request(app).get('/api/v1/health');
      expect(degraded.status).toBe(503);
      expect(degraded.body.status).toBe('degraded');
      expect(degraded.body.services.database.status).toBe('disconnected');
    });
  });
});
