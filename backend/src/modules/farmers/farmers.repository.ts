import type pg from 'pg';
import type {
  BulkImportResult,
  EnableStatus,
  Farmer,
  FarmerInput,
  FarmerSortField,
  FarmersQuery,
  PaginatedFarmersResult,
} from './farmers.types.js';

export interface IFarmersRepository {
  create(input: FarmerInput): Promise<Farmer>;
  update(id: number, input: FarmerInput): Promise<Farmer | null>;
  delete(id: number): Promise<boolean>;
  findById(id: number): Promise<Farmer | null>;
  findMany(query: FarmersQuery): Promise<PaginatedFarmersResult>;
  findAllForExport(query: Omit<FarmersQuery, 'page' | 'limit'>): Promise<Farmer[]>;
  bulkUpsert(inputs: FarmerInput[]): Promise<BulkImportResult>;
}

interface FarmerRow {
  id: string | number;
  station_id: string;
  farmer_code: string;
  farmer_name: string;
  mobile_number: string;
  enable: EnableStatus;
  created_at: Date | string;
  updated_at: Date | string;
}

const SORT_COLUMN_MAP: Record<FarmerSortField, string> = {
  id: 'id',
  stationId: 'station_id',
  farmerCode: 'farmer_code',
  farmerName: 'farmer_name',
  mobileNumber: 'mobile_number',
  enable: 'enable',
  updatedAt: 'updated_at',
};

function mapRow(row: FarmerRow): Farmer {
  return {
    id: Number(row.id),
    stationId: row.station_id,
    farmerCode: row.farmer_code,
    farmerName: row.farmer_name,
    mobileNumber: row.mobile_number,
    enable: row.enable,
    createdAt:
      row.created_at instanceof Date
        ? row.created_at.toISOString()
        : new Date(row.created_at).toISOString(),
    updatedAt:
      row.updated_at instanceof Date
        ? row.updated_at.toISOString()
        : new Date(row.updated_at).toISOString(),
  };
}

function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, '\\$&');
}

export class FarmersRepository implements IFarmersRepository {
  constructor(private readonly pool: pg.Pool) {}

  async create(input: FarmerInput): Promise<Farmer> {
    const sql = `
      INSERT INTO farmers (station_id, farmer_code, farmer_name, mobile_number, enable)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, station_id, farmer_code, farmer_name, mobile_number, enable, created_at, updated_at
    `;
    const result = await this.pool.query<FarmerRow>(sql, [
      input.stationId,
      input.farmerCode,
      input.farmerName,
      input.mobileNumber,
      input.enable,
    ]);
    return mapRow(result.rows[0]);
  }

  async update(id: number, input: FarmerInput): Promise<Farmer | null> {
    const sql = `
      UPDATE farmers
      SET station_id = $2,
          farmer_code = $3,
          farmer_name = $4,
          mobile_number = $5,
          enable = $6,
          updated_at = NOW()
      WHERE id = $1
      RETURNING id, station_id, farmer_code, farmer_name, mobile_number, enable, created_at, updated_at
    `;
    const result = await this.pool.query<FarmerRow>(sql, [
      id,
      input.stationId,
      input.farmerCode,
      input.farmerName,
      input.mobileNumber,
      input.enable,
    ]);
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.pool.query('DELETE FROM farmers WHERE id = $1', [id]);
    return (result.rowCount ?? 0) > 0;
  }

  async findById(id: number): Promise<Farmer | null> {
    const sql = `
      SELECT id, station_id, farmer_code, farmer_name, mobile_number, enable, created_at, updated_at
      FROM farmers
      WHERE id = $1
    `;
    const result = await this.pool.query<FarmerRow>(sql, [id]);
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  private buildWhereClause(query: Pick<FarmersQuery, 'stationId' | 'search' | 'enable'>) {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (query.stationId) {
      params.push(query.stationId);
      conditions.push(`station_id = $${params.length}`);
    }

    if (query.search) {
      params.push(`%${escapeLike(query.search)}%`);
      const p = `$${params.length}`;
      conditions.push(`(farmer_name ILIKE ${p} ESCAPE '\\' OR farmer_code ILIKE ${p} ESCAPE '\\')`);
    }

    if (query.enable) {
      params.push(query.enable);
      conditions.push(`enable = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    return { whereClause, params };
  }

  async findMany(query: FarmersQuery): Promise<PaginatedFarmersResult> {
    const { whereClause, params } = this.buildWhereClause(query);
    const sortCol = SORT_COLUMN_MAP[query.sortBy] ?? 'id';
    const sortDir = query.sortOrder === 'ASC' ? 'ASC' : 'DESC';
    const secondary = sortCol === 'id' ? '' : `, id ${sortDir}`;

    const offset = (query.page - 1) * query.limit;
    const dataParams = [...params, query.limit, offset];

    const dataSql = `
      SELECT id, station_id, farmer_code, farmer_name, mobile_number, enable, created_at, updated_at
      FROM farmers
      ${whereClause}
      ORDER BY ${sortCol} ${sortDir}${secondary}
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;

    const countSql = `SELECT COUNT(*)::int AS total FROM farmers ${whereClause}`;
    const stationsSql = `
      SELECT DISTINCT station_id FROM (
        SELECT station_id FROM farmers
        UNION
        SELECT station_id FROM records
      ) s
      ORDER BY station_id ASC
    `;

    const [dataRes, countRes, stationsRes] = await Promise.all([
      this.pool.query<FarmerRow>(dataSql, dataParams),
      this.pool.query<{ total: number }>(countSql, params),
      this.pool.query<{ station_id: string }>(stationsSql),
    ]);

    const totalRecords = Number(countRes.rows[0]?.total ?? 0);
    const totalPages = Math.max(1, Math.ceil(totalRecords / query.limit));

    return {
      farmers: dataRes.rows.map(mapRow),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalRecords,
        totalPages,
      },
      stations: stationsRes.rows.map((r) => r.station_id),
    };
  }

  async findAllForExport(query: Omit<FarmersQuery, 'page' | 'limit'>): Promise<Farmer[]> {
    const { whereClause, params } = this.buildWhereClause(query);
    const sortCol = SORT_COLUMN_MAP[query.sortBy] ?? 'id';
    const sortDir = query.sortOrder === 'ASC' ? 'ASC' : 'DESC';
    const secondary = sortCol === 'id' ? '' : `, id ${sortDir}`;

    const sql = `
      SELECT id, station_id, farmer_code, farmer_name, mobile_number, enable, created_at, updated_at
      FROM farmers
      ${whereClause}
      ORDER BY ${sortCol} ${sortDir}${secondary}
    `;
    const result = await this.pool.query<FarmerRow>(sql, params);
    return result.rows.map(mapRow);
  }

  async bulkUpsert(inputs: FarmerInput[]): Promise<BulkImportResult> {
    const client = await this.pool.connect();
    let createdCount = 0;
    let updatedCount = 0;

    try {
      await client.query('BEGIN');
      for (const item of inputs) {
        const res = await client.query<{ inserted: boolean }>(
          `
          INSERT INTO farmers (station_id, farmer_code, farmer_name, mobile_number, enable)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (station_id, farmer_code)
          DO UPDATE SET
            farmer_name = EXCLUDED.farmer_name,
            mobile_number = EXCLUDED.mobile_number,
            enable = EXCLUDED.enable,
            updated_at = NOW()
          RETURNING (xmax = 0) AS inserted
          `,
          [item.stationId, item.farmerCode, item.farmerName, item.mobileNumber, item.enable]
        );
        if (res.rows[0]?.inserted) {
          createdCount += 1;
        } else {
          updatedCount += 1;
        }
      }
      await client.query('COMMIT');
      return {
        importedCount: createdCount + updatedCount,
        createdCount,
        updatedCount,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
