import type {
  MilkRecord,
  MilkRecordInput,
  PaginatedRecordsResult,
  RecordsQuery,
} from './records.types.js';
import type { IRecordsRepository, StationSummary } from './records.repository.js';

/**
 * Development-only in-memory repository used strictly when USE_IN_MEMORY_DB=true
 * (e.g., running the local server before PostgreSQL credentials are configured).
 */
export class InMemoryRecordsRepository implements IRecordsRepository {
  private readonly records: MilkRecord[] = [];
  private nextId = 1;

  async insert(input: MilkRecordInput): Promise<MilkRecord> {
    const record: MilkRecord = {
      ...input,
      id: this.nextId++,
      receivedAt: new Date().toISOString(),
    };
    this.records.push(record);
    return record;
  }

  async findById(id: number): Promise<MilkRecord | null> {
    return this.records.find((r) => r.id === id) ?? null;
  }

  async findMany(query: RecordsQuery): Promise<PaginatedRecordsResult> {
    const filtered = this.records.filter((r) => {
      if (query.shift && r.SHIFT !== query.shift) return false;
      if (query.stationId) {
        if (!r.StationID.toLowerCase().includes(query.stationId.toLowerCase())) {
          return false;
        }
      }
      return true;
    });

    const dir = query.sortOrder === 'ASC' ? 1 : -1;
    const sorted = [...filtered].sort((a, b) => {
      const va = a[query.sortBy];
      const vb = b[query.sortBy];
      let cmp = 0;
      if (typeof va === 'number' && typeof vb === 'number') {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb));
      }
      if (cmp !== 0) return cmp * dir;
      return (a.id - b.id) * dir;
    });

    const totalRecords = sorted.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / query.limit));
    const offset = (query.page - 1) * query.limit;
    const pageRecords = sorted.slice(offset, offset + query.limit);

    const morningRecords = filtered.filter((r) => r.SHIFT === 'M').length;
    const eveningRecords = filtered.filter((r) => r.SHIFT === 'E').length;
    const activeStations = new Set(filtered.map((r) => r.StationID)).size;
    const lastReceivedAt =
      filtered.length > 0
        ? filtered.reduce(
            (latest, r) => (r.receivedAt > latest ? r.receivedAt : latest),
            filtered[0].receivedAt
          )
        : null;

    return {
      records: pageRecords,
      pagination: {
        page: query.page,
        limit: query.limit,
        totalRecords,
        totalPages,
      },
      summary: {
        totalRecords,
        morningRecords,
        eveningRecords,
        activeStations,
        lastReceivedAt,
      },
    };
  }

  async listStations(): Promise<StationSummary[]> {
    const grouped = new Map<string, { recordCount: number; lastReceivedAt: string }>();
    for (const r of this.records) {
      const existing = grouped.get(r.StationID);
      if (!existing) {
        grouped.set(r.StationID, { recordCount: 1, lastReceivedAt: r.receivedAt });
      } else {
        existing.recordCount += 1;
        if (r.receivedAt > existing.lastReceivedAt) {
          existing.lastReceivedAt = r.receivedAt;
        }
      }
    }

    return Array.from(grouped.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([stationId, info]) => ({
        stationId,
        recordCount: info.recordCount,
        lastReceivedAt: info.lastReceivedAt,
      }));
  }
}
