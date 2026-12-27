import { Decimal128, type Collection, type Db, type Filter } from 'mongodb';
import type {
  AnimalValue,
  FEntryValue,
  MilkRecord,
  MilkRecordInput,
  PaginatedRecordsResult,
  RecordsQuery,
  ShiftValue,
  SortableField,
} from './records.types.js';
import type { IRecordsRepository, StationSummary } from './records.repository.js';

interface MongoRecordDocument {
  id: number;
  SRNO: number;
  IDNO: number;
  TIME: string;
  SHIFT: ShiftValue;
  Animal: AnimalValue;
  RecordType: number;
  FatVal: Decimal128 | number;
  FEntry: FEntryValue;
  SnfVal: Decimal128 | number;
  ClrVal: Decimal128 | number;
  Water: number;
  Ltr: Decimal128 | number;
  Rate: Decimal128 | number;
  Rs: Decimal128 | number;
  Protine: Decimal128 | number;
  Lacto: Decimal128 | number;
  StationID: string;
  receivedAt: Date;
}

interface CounterDocument {
  _id: string;
  seq: number;
}

const SORT_FIELD_MAP: Record<SortableField, keyof MongoRecordDocument> = {
  id: 'id',
  receivedAt: 'receivedAt',
  SRNO: 'SRNO',
  IDNO: 'IDNO',
  TIME: 'TIME',
  SHIFT: 'SHIFT',
  Animal: 'Animal',
  RecordType: 'RecordType',
  FatVal: 'FatVal',
  FEntry: 'FEntry',
  SnfVal: 'SnfVal',
  ClrVal: 'ClrVal',
  Water: 'Water',
  Ltr: 'Ltr',
  Rate: 'Rate',
  Rs: 'Rs',
  Protine: 'Protine',
  Lacto: 'Lacto',
  StationID: 'StationID',
};

function toDecimal128(value: number): Decimal128 {
  return Decimal128.fromString(value.toFixed(2));
}

function fromDecimal(value: Decimal128 | number): number {
  if (typeof value === 'number') return value;
  return Number(value.toString());
}

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapDocToRecord(doc: MongoRecordDocument): MilkRecord {
  return {
    id: doc.id,
    SRNO: doc.SRNO,
    IDNO: doc.IDNO,
    TIME: doc.TIME,
    SHIFT: doc.SHIFT,
    Animal: doc.Animal,
    RecordType: doc.RecordType,
    FatVal: fromDecimal(doc.FatVal),
    FEntry: doc.FEntry,
    SnfVal: fromDecimal(doc.SnfVal),
    ClrVal: fromDecimal(doc.ClrVal),
    Water: doc.Water,
    Ltr: fromDecimal(doc.Ltr),
    Rate: fromDecimal(doc.Rate),
    Rs: fromDecimal(doc.Rs),
    Protine: fromDecimal(doc.Protine),
    Lacto: fromDecimal(doc.Lacto),
    StationID: doc.StationID,
    receivedAt: doc.receivedAt.toISOString(),
  };
}

export class MongoRecordsRepository implements IRecordsRepository {
  private readonly records: Collection<MongoRecordDocument>;
  private readonly counters: Collection<CounterDocument>;

  constructor(db: Db) {
    this.records = db.collection<MongoRecordDocument>('records');
    this.counters = db.collection<CounterDocument>('counters');
  }

  private async nextSequenceId(): Promise<number> {
    const result = await this.counters.findOneAndUpdate(
      { _id: 'record_id' },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: 'after' }
    );
    if (!result || typeof result.seq !== 'number') {
      throw new Error('Failed to generate sequential record ID');
    }
    return result.seq;
  }

  async insert(input: MilkRecordInput): Promise<MilkRecord> {
    const id = await this.nextSequenceId();
    const doc: MongoRecordDocument = {
      id,
      SRNO: input.SRNO,
      IDNO: input.IDNO,
      TIME: input.TIME,
      SHIFT: input.SHIFT,
      Animal: input.Animal,
      RecordType: input.RecordType,
      FatVal: toDecimal128(input.FatVal),
      FEntry: input.FEntry,
      SnfVal: toDecimal128(input.SnfVal),
      ClrVal: toDecimal128(input.ClrVal),
      Water: input.Water,
      Ltr: toDecimal128(input.Ltr),
      Rate: toDecimal128(input.Rate),
      Rs: toDecimal128(input.Rs),
      Protine: toDecimal128(input.Protine),
      Lacto: toDecimal128(input.Lacto),
      StationID: input.StationID,
      receivedAt: new Date(),
    };

    await this.records.insertOne(doc);
    return mapDocToRecord(doc);
  }

  async findById(id: number): Promise<MilkRecord | null> {
    const doc = await this.records.findOne({ id });
    return doc ? mapDocToRecord(doc) : null;
  }

  async findMany(query: RecordsQuery): Promise<PaginatedRecordsResult> {
    const filter: Filter<MongoRecordDocument> = {};
    if (query.shift) {
      filter.SHIFT = query.shift;
    }
    if (query.stationId) {
      filter.StationID = { $regex: escapeRegExp(query.stationId), $options: 'i' };
    }

    const sortField = SORT_FIELD_MAP[query.sortBy] ?? 'receivedAt';
    const sortDir = query.sortOrder === 'ASC' ? 1 : -1;
    const sortSpec: Record<string, 1 | -1> =
      sortField === 'id' ? { id: sortDir } : { [sortField]: sortDir, id: sortDir };

    const offset = (query.page - 1) * query.limit;

    const [docs, aggResult, distinctStations] = await Promise.all([
      this.records
        .find(filter)
        .sort(sortSpec)
        .skip(offset)
        .limit(query.limit)
        .toArray(),
      this.records
        .aggregate<{
          totalRecords: number;
          morningRecords: number;
          eveningRecords: number;
          lastReceivedAt: Date | null;
        }>([
          { $match: filter },
          {
            $group: {
              _id: null,
              totalRecords: { $sum: 1 },
              morningRecords: {
                $sum: { $cond: [{ $eq: ['$SHIFT', 'M'] }, 1, 0] },
              },
              eveningRecords: {
                $sum: { $cond: [{ $eq: ['$SHIFT', 'E'] }, 1, 0] },
              },
              lastReceivedAt: { $max: '$receivedAt' },
            },
          },
        ])
        .toArray(),
      this.records.distinct('StationID', filter),
    ]);

    const summaryStats = aggResult[0] ?? {
      totalRecords: 0,
      morningRecords: 0,
      eveningRecords: 0,
      lastReceivedAt: null,
    };

    const totalRecords = summaryStats.totalRecords;
    const totalPages = Math.max(1, Math.ceil(totalRecords / query.limit));

    return {
      records: docs.map(mapDocToRecord),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalRecords,
        totalPages,
      },
      summary: {
        totalRecords,
        morningRecords: summaryStats.morningRecords,
        eveningRecords: summaryStats.eveningRecords,
        activeStations: distinctStations.length,
        lastReceivedAt: summaryStats.lastReceivedAt
          ? summaryStats.lastReceivedAt.toISOString()
          : null,
      },
    };
  }

  async listStations(): Promise<StationSummary[]> {
    const rows = await this.records
      .aggregate<{
        _id: string;
        recordCount: number;
        lastReceivedAt: Date;
      }>([
        {
          $group: {
            _id: '$StationID',
            recordCount: { $sum: 1 },
            lastReceivedAt: { $max: '$receivedAt' },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray();

    return rows.map((row) => ({
      stationId: row._id,
      recordCount: row.recordCount,
      lastReceivedAt: row.lastReceivedAt.toISOString(),
    }));
  }
}
