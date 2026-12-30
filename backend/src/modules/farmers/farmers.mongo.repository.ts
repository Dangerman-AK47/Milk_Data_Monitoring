import type { Collection, Db, Filter } from 'mongodb';
import type {
  BulkImportResult,
  EnableStatus,
  Farmer,
  FarmerInput,
  FarmerSortField,
  FarmersQuery,
  PaginatedFarmersResult,
} from './farmers.types.js';
import type { IFarmersRepository } from './farmers.repository.js';

interface MongoFarmerDocument {
  id: number;
  stationId: string;
  farmerCode: string;
  farmerName: string;
  mobileNumber: string;
  enable: EnableStatus;
  createdAt: Date;
  updatedAt: Date;
}

interface CounterDocument {
  _id: string;
  seq: number;
}

const SORT_FIELD_MAP: Record<FarmerSortField, keyof MongoFarmerDocument> = {
  id: 'id',
  stationId: 'stationId',
  farmerCode: 'farmerCode',
  farmerName: 'farmerName',
  mobileNumber: 'mobileNumber',
  enable: 'enable',
  updatedAt: 'updatedAt',
};

function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function mapDoc(doc: MongoFarmerDocument): Farmer {
  return {
    id: doc.id,
    stationId: doc.stationId,
    farmerCode: doc.farmerCode,
    farmerName: doc.farmerName,
    mobileNumber: doc.mobileNumber,
    enable: doc.enable,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export class MongoFarmersRepository implements IFarmersRepository {
  private readonly farmers: Collection<MongoFarmerDocument>;
  private readonly records: Collection<{ StationID: string }>;
  private readonly counters: Collection<CounterDocument>;

  constructor(db: Db) {
    this.farmers = db.collection<MongoFarmerDocument>('farmers');
    this.records = db.collection<{ StationID: string }>('records');
    this.counters = db.collection<CounterDocument>('counters');
  }

  private async nextSequenceId(increment = 1): Promise<number> {
    const result = await this.counters.findOneAndUpdate(
      { _id: 'farmer_id' },
      { $inc: { seq: increment } },
      { upsert: true, returnDocument: 'after' }
    );
    if (!result || typeof result.seq !== 'number') {
      throw new Error('Failed to generate sequential farmer ID');
    }
    return result.seq;
  }

  async create(input: FarmerInput): Promise<Farmer> {
    const id = await this.nextSequenceId();
    const now = new Date();
    const doc: MongoFarmerDocument = {
      id,
      stationId: input.stationId,
      farmerCode: input.farmerCode,
      farmerName: input.farmerName,
      mobileNumber: input.mobileNumber,
      enable: input.enable,
      createdAt: now,
      updatedAt: now,
    };
    await this.farmers.insertOne(doc);
    return mapDoc(doc);
  }

  async update(id: number, input: FarmerInput): Promise<Farmer | null> {
    const result = await this.farmers.findOneAndUpdate(
      { id },
      {
        $set: {
          stationId: input.stationId,
          farmerCode: input.farmerCode,
          farmerName: input.farmerName,
          mobileNumber: input.mobileNumber,
          enable: input.enable,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );
    return result ? mapDoc(result) : null;
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.farmers.deleteOne({ id });
    return result.deletedCount > 0;
  }

  async findById(id: number): Promise<Farmer | null> {
    const doc = await this.farmers.findOne({ id });
    return doc ? mapDoc(doc) : null;
  }

  private buildFilter(query: Pick<FarmersQuery, 'stationId' | 'search' | 'enable'>): Filter<MongoFarmerDocument> {
    const filter: Filter<MongoFarmerDocument> = {};
    if (query.stationId) {
      filter.stationId = query.stationId;
    }
    if (query.enable) {
      filter.enable = query.enable;
    }
    if (query.search) {
      const regex = { $regex: escapeRegExp(query.search), $options: 'i' };
      filter.$or = [{ farmerName: regex }, { farmerCode: regex }];
    }
    return filter;
  }

  async findMany(query: FarmersQuery): Promise<PaginatedFarmersResult> {
    const filter = this.buildFilter(query);
    const sortField = SORT_FIELD_MAP[query.sortBy] ?? 'id';
    const sortDir = query.sortOrder === 'ASC' ? 1 : -1;
    const sortSpec: Record<string, 1 | -1> =
      sortField === 'id' ? { id: sortDir } : { [sortField]: sortDir, id: sortDir };
    const offset = (query.page - 1) * query.limit;

    const [docs, totalRecords, farmerStations, recordStations] = await Promise.all([
      this.farmers.find(filter).sort(sortSpec).skip(offset).limit(query.limit).toArray(),
      this.farmers.countDocuments(filter),
      this.farmers.distinct('stationId'),
      this.records.distinct('StationID'),
    ]);

    const totalPages = Math.max(1, Math.ceil(totalRecords / query.limit));
    const stations = Array.from(new Set([...farmerStations, ...recordStations])).sort((a, b) =>
      a.localeCompare(b)
    );

    return {
      farmers: docs.map(mapDoc),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalRecords,
        totalPages,
      },
      stations,
    };
  }

  async findAllForExport(query: Omit<FarmersQuery, 'page' | 'limit'>): Promise<Farmer[]> {
    const filter = this.buildFilter(query);
    const sortField = SORT_FIELD_MAP[query.sortBy] ?? 'id';
    const sortDir = query.sortOrder === 'ASC' ? 1 : -1;
    const sortSpec: Record<string, 1 | -1> =
      sortField === 'id' ? { id: sortDir } : { [sortField]: sortDir, id: sortDir };

    const docs = await this.farmers.find(filter).sort(sortSpec).toArray();
    return docs.map(mapDoc);
  }

  async bulkUpsert(inputs: FarmerInput[]): Promise<BulkImportResult> {
    let createdCount = 0;
    let updatedCount = 0;
    const now = new Date();

    for (const item of inputs) {
      const existing = await this.farmers.findOne({
        stationId: item.stationId,
        farmerCode: item.farmerCode,
      });

      if (existing) {
        await this.farmers.updateOne(
          { id: existing.id },
          {
            $set: {
              farmerName: item.farmerName,
              mobileNumber: item.mobileNumber,
              enable: item.enable,
              updatedAt: now,
            },
          }
        );
        updatedCount += 1;
      } else {
        const id = await this.nextSequenceId();
        await this.farmers.insertOne({
          id,
          stationId: item.stationId,
          farmerCode: item.farmerCode,
          farmerName: item.farmerName,
          mobileNumber: item.mobileNumber,
          enable: item.enable,
          createdAt: now,
          updatedAt: now,
        });
        createdCount += 1;
      }
    }

    return {
      importedCount: createdCount + updatedCount,
      createdCount,
      updatedCount,
    };
  }
}
