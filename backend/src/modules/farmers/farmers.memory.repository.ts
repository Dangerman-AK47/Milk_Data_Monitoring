import type {
  BulkImportResult,
  Farmer,
  FarmerInput,
  FarmersQuery,
  PaginatedFarmersResult,
} from './farmers.types.js';
import type { IFarmersRepository } from './farmers.repository.js';
import type { IRecordsRepository } from '../records/records.repository.js';

export class DuplicateFarmerError extends Error {
  constructor() {
    super('A farmer with this Farmer Code already exists for the selected Station ID');
    this.name = 'DuplicateFarmerError';
  }
}

export class InMemoryFarmersRepository implements IFarmersRepository {
  private readonly farmers: Farmer[] = [];
  private nextId = 1;

  constructor(private readonly recordsRepository?: IRecordsRepository) {}

  async create(input: FarmerInput): Promise<Farmer> {
    const duplicate = this.farmers.find(
      (f) =>
        f.stationId.toLowerCase() === input.stationId.toLowerCase() &&
        f.farmerCode.toLowerCase() === input.farmerCode.toLowerCase()
    );
    if (duplicate) {
      throw new DuplicateFarmerError();
    }

    const now = new Date().toISOString();
    const farmer: Farmer = {
      ...input,
      id: this.nextId++,
      createdAt: now,
      updatedAt: now,
    };
    this.farmers.push(farmer);
    return farmer;
  }

  async update(id: number, input: FarmerInput): Promise<Farmer | null> {
    const index = this.farmers.findIndex((f) => f.id === id);
    if (index === -1) return null;

    const duplicate = this.farmers.find(
      (f) =>
        f.id !== id &&
        f.stationId.toLowerCase() === input.stationId.toLowerCase() &&
        f.farmerCode.toLowerCase() === input.farmerCode.toLowerCase()
    );
    if (duplicate) {
      throw new DuplicateFarmerError();
    }

    const updated: Farmer = {
      ...this.farmers[index],
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.farmers[index] = updated;
    return updated;
  }

  async delete(id: number): Promise<boolean> {
    const index = this.farmers.findIndex((f) => f.id === id);
    if (index === -1) return false;
    this.farmers.splice(index, 1);
    return true;
  }

  async findById(id: number): Promise<Farmer | null> {
    return this.farmers.find((f) => f.id === id) ?? null;
  }

  private filterAndSort(query: Omit<FarmersQuery, 'page' | 'limit'>): Farmer[] {
    const filtered = this.farmers.filter((f) => {
      if (query.stationId && f.stationId !== query.stationId) return false;
      if (query.enable && f.enable !== query.enable) return false;
      if (query.search) {
        const needle = query.search.toLowerCase();
        if (
          !f.farmerName.toLowerCase().includes(needle) &&
          !f.farmerCode.toLowerCase().includes(needle)
        ) {
          return false;
        }
      }
      return true;
    });

    const dir = query.sortOrder === 'ASC' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const va = a[query.sortBy];
      const vb = b[query.sortBy];
      const cmp =
        typeof va === 'number' && typeof vb === 'number'
          ? va - vb
          : String(va).localeCompare(String(vb));
      if (cmp !== 0) return cmp * dir;
      return (a.id - b.id) * dir;
    });
  }

  async findMany(query: FarmersQuery): Promise<PaginatedFarmersResult> {
    const sorted = this.filterAndSort(query);
    const totalRecords = sorted.length;
    const totalPages = Math.max(1, Math.ceil(totalRecords / query.limit));
    const offset = (query.page - 1) * query.limit;

    const recordStations = this.recordsRepository
      ? (await this.recordsRepository.listStations()).map((s) => s.stationId)
      : [];
    const stationSet = new Set<string>([
      ...this.farmers.map((f) => f.stationId),
      ...recordStations,
    ]);

    return {
      farmers: sorted.slice(offset, offset + query.limit),
      pagination: {
        page: query.page,
        limit: query.limit,
        totalRecords,
        totalPages,
      },
      stations: Array.from(stationSet).sort((a, b) => a.localeCompare(b)),
    };
  }

  async findAllForExport(query: Omit<FarmersQuery, 'page' | 'limit'>): Promise<Farmer[]> {
    return this.filterAndSort(query);
  }

  async bulkUpsert(inputs: FarmerInput[]): Promise<BulkImportResult> {
    let createdCount = 0;
    let updatedCount = 0;
    const now = new Date().toISOString();

    for (const item of inputs) {
      const existing = this.farmers.find(
        (f) =>
          f.stationId.toLowerCase() === item.stationId.toLowerCase() &&
          f.farmerCode.toLowerCase() === item.farmerCode.toLowerCase()
      );
      if (existing) {
        existing.stationId = item.stationId;
        existing.farmerCode = item.farmerCode;
        existing.farmerName = item.farmerName;
        existing.mobileNumber = item.mobileNumber;
        existing.enable = item.enable;
        existing.updatedAt = now;
        updatedCount += 1;
      } else {
        this.farmers.push({
          ...item,
          id: this.nextId++,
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
