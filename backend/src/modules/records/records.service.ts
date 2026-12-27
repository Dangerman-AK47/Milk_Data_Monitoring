import type {
  MilkRecord,
  MilkRecordInput,
  PaginatedRecordsResult,
  RecordsQuery,
} from './records.types.js';
import type { IRecordsRepository, StationSummary } from './records.repository.js';
import type { SseManager } from '../events/sse.manager.js';

export class RecordsService {
  constructor(
    private readonly repository: IRecordsRepository,
    private readonly sseManager: SseManager
  ) {}

  async createRecord(input: MilkRecordInput): Promise<MilkRecord> {
    const created = await this.repository.insert(input);
    this.sseManager.broadcastRecordCreated(created);
    return created;
  }

  async getRecords(query: RecordsQuery): Promise<PaginatedRecordsResult> {
    return this.repository.findMany(query);
  }

  async getRecordById(id: number): Promise<MilkRecord | null> {
    return this.repository.findById(id);
  }

  async getStations(): Promise<StationSummary[]> {
    return this.repository.listStations();
  }
}
