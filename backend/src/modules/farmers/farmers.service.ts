import type { IFarmersRepository } from './farmers.repository.js';
import type {
  BulkImportResult,
  Farmer,
  FarmerInput,
  FarmersQuery,
  PaginatedFarmersResult,
} from './farmers.types.js';

export class FarmersService {
  constructor(private readonly repository: IFarmersRepository) {}

  async createFarmer(input: FarmerInput): Promise<Farmer> {
    return this.repository.create(input);
  }

  async updateFarmer(id: number, input: FarmerInput): Promise<Farmer | null> {
    return this.repository.update(id, input);
  }

  async deleteFarmer(id: number): Promise<boolean> {
    return this.repository.delete(id);
  }

  async listFarmers(query: FarmersQuery): Promise<PaginatedFarmersResult> {
    return this.repository.findMany(query);
  }

  async exportFarmers(query: Omit<FarmersQuery, 'page' | 'limit'>): Promise<Farmer[]> {
    return this.repository.findAllForExport(query);
  }

  async importFarmers(inputs: FarmerInput[]): Promise<BulkImportResult> {
    return this.repository.bulkUpsert(inputs);
  }
}
