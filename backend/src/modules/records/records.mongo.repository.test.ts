import { Decimal128, type Db } from 'mongodb';
import { beforeEach, describe, expect, it } from 'vitest';
import { MongoRecordsRepository } from './records.mongo.repository.js';
import type { MilkRecordInput } from './records.types.js';

interface StoredMongoDoc extends Record<string, unknown> {
  id: number;
  SRNO: number;
  IDNO: number;
  TIME: string;
  SHIFT: 'M' | 'E';
  Animal: 'C' | 'B' | 'M' | 'A';
  RecordType: number;
  FatVal: Decimal128;
  FEntry: 'A' | 'M';
  SnfVal: Decimal128;
  ClrVal: Decimal128;
  Water: number;
  Ltr: Decimal128;
  Rate: Decimal128;
  Rs: Decimal128;
  Protine: Decimal128;
  Lacto: Decimal128;
  StationID: string;
  receivedAt: Date;
}

class FakeMongoDb {
  public docs: StoredMongoDoc[] = [];
  private seq = 0;

  collection(name: string) {
    if (name === 'counters') {
      return {
        findOneAndUpdate: async () => {
          this.seq += 1;
          return { _id: 'record_id', seq: this.seq };
        },
      };
    }

    const filterDocs = (filter: Record<string, unknown>) =>
      this.docs.filter((doc) => {
        if (filter.id !== undefined && doc.id !== filter.id) return false;
        if (filter.SHIFT !== undefined && doc.SHIFT !== filter.SHIFT) return false;
        if (filter.StationID && typeof filter.StationID === 'object') {
          const { $regex, $options } = filter.StationID as { $regex: string; $options?: string };
          const regex = new RegExp($regex, $options);
          if (!regex.test(doc.StationID)) return false;
        }
        return true;
      });

    return {
      insertOne: async (doc: StoredMongoDoc) => {
        this.docs.push(doc);
        return { acknowledged: true };
      },
      findOne: async (filter: Record<string, unknown>) => {
        return filterDocs(filter)[0] ?? null;
      },
      find: (filter: Record<string, unknown>) => {
        let rows = filterDocs(filter);
        let skipVal = 0;
        let limitVal = rows.length;
        const cursor = {
          sort: (spec: Record<string, 1 | -1>) => {
            const entries = Object.entries(spec);
            rows = [...rows].sort((a, b) => {
              for (const [key, dir] of entries) {
                const va = a[key];
                const vb = b[key];
                let cmp = 0;
                if (va instanceof Date && vb instanceof Date) {
                  cmp = va.getTime() - vb.getTime();
                } else if (va instanceof Decimal128 && vb instanceof Decimal128) {
                  cmp = Number(va.toString()) - Number(vb.toString());
                } else if (typeof va === 'number' && typeof vb === 'number') {
                  cmp = va - vb;
                } else {
                  cmp = String(va).localeCompare(String(vb));
                }
                if (cmp !== 0) return cmp * dir;
              }
              return 0;
            });
            return cursor;
          },
          skip: (n: number) => {
            skipVal = n;
            return cursor;
          },
          limit: (n: number) => {
            limitVal = n;
            return cursor;
          },
          toArray: async () => rows.slice(skipVal, skipVal + limitVal),
        };
        return cursor;
      },
      distinct: async (field: string, filter: Record<string, unknown>) => {
        const matched = filterDocs(filter);
        return Array.from(new Set(matched.map((d) => String(d[field]))));
      },
      aggregate: (pipeline: Array<Record<string, unknown>>) => ({
        toArray: async () => {
          const matchStage = pipeline.find((s) => '$match' in s) as
            | { $match: Record<string, unknown> }
            | undefined;
          const rows = matchStage ? filterDocs(matchStage.$match) : this.docs;
          const groupStage = pipeline.find((s) => '$group' in s) as
            | { $group: { _id: unknown } }
            | undefined;

          if (groupStage?.$group._id === '$StationID') {
            const map = new Map<string, { recordCount: number; lastReceivedAt: Date }>();
            for (const row of rows) {
              const cur = map.get(row.StationID);
              if (!cur) {
                map.set(row.StationID, { recordCount: 1, lastReceivedAt: row.receivedAt });
              } else {
                cur.recordCount += 1;
                if (row.receivedAt > cur.lastReceivedAt) cur.lastReceivedAt = row.receivedAt;
              }
            }
            return Array.from(map.entries())
              .sort(([a], [b]) => a.localeCompare(b))
              .map(([_id, info]) => ({ _id, ...info }));
          }

          if (rows.length === 0) return [];
          return [
            {
              _id: null,
              totalRecords: rows.length,
              morningRecords: rows.filter((r) => r.SHIFT === 'M').length,
              eveningRecords: rows.filter((r) => r.SHIFT === 'E').length,
              lastReceivedAt: rows.reduce(
                (max, r) => (r.receivedAt > max ? r.receivedAt : max),
                rows[0].receivedAt
              ),
            },
          ];
        },
      }),
    };
  }
}

function sampleInput(overrides: Partial<MilkRecordInput> = {}): MilkRecordInput {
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

describe('MongoRecordsRepository', () => {
  let fakeDb: FakeMongoDb;
  let repo: MongoRecordsRepository;

  beforeEach(() => {
    fakeDb = new FakeMongoDb();
    repo = new MongoRecordsRepository(fakeDb as unknown as Db);
  });

  it('stores Decimal128 values and maps exact MilkRecord fields back', async () => {
    const saved = await repo.insert(sampleInput());
    expect(saved.id).toBe(1);
    expect(saved.FatVal).toBe(4.25);
    expect(saved.Rs).toBe(531.25);
    expect(saved.Protine).toBe(3.25);
    expect(fakeDb.docs[0].FatVal).toBeInstanceOf(Decimal128);
    expect(fakeDb.docs[0].Rs).toBeInstanceOf(Decimal128);

    const found = await repo.findById(1);
    expect(found).toMatchObject(sampleInput());
  });

  it('filters by shift and partial StationID, paginates, and lists stations', async () => {
    await repo.insert(sampleInput({ SRNO: 1, SHIFT: 'M', StationID: 'STATION_001' }));
    await repo.insert(sampleInput({ SRNO: 2, SHIFT: 'E', StationID: 'STATION_NORTH_01' }));
    await repo.insert(sampleInput({ SRNO: 3, SHIFT: 'E', StationID: 'STATION_NORTH_02' }));

    const filtered = await repo.findMany({
      shift: 'E',
      stationId: 'north',
      page: 1,
      limit: 1,
      sortBy: 'id',
      sortOrder: 'DESC',
    });

    expect(filtered.records).toHaveLength(1);
    expect(filtered.records[0].SRNO).toBe(3);
    expect(filtered.pagination).toEqual({
      page: 1,
      limit: 1,
      totalRecords: 2,
      totalPages: 2,
    });
    expect(filtered.summary).toMatchObject({
      totalRecords: 2,
      morningRecords: 0,
      eveningRecords: 2,
      activeStations: 2,
    });

    const stations = await repo.listStations();
    expect(stations.map((s) => s.stationId)).toEqual([
      'STATION_001',
      'STATION_NORTH_01',
      'STATION_NORTH_02',
    ]);
  });
});
