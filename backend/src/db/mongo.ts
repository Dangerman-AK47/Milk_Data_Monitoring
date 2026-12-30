import { MongoClient, type Db } from 'mongodb';
import type { AppConfig } from '../config/env.js';
import { logger } from '../utils/logger.js';

export interface MongoConnection {
  client: MongoClient;
  db: Db;
}

export async function connectMongo(config: AppConfig['mongo']): Promise<MongoConnection> {
  if (!config.uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB Atlas');
  }

  const client = new MongoClient(config.uri, {
    maxPoolSize: 20,
    minPoolSize: 2,
    serverSelectionTimeoutMS: 5000,
    connectTimeoutMS: 10000,
  });

  await client.connect();
  const db = client.db(config.dbName);

  // Ensure indexes exist for high-volume queries and unique sequential IDs
  const records = db.collection('records');
  const farmers = db.collection('farmers');
  await Promise.all([
    records.createIndex({ id: 1 }, { unique: true, name: 'idx_records_id_unique' }),
    records.createIndex({ receivedAt: -1, id: -1 }, { name: 'idx_records_receivedAt_id' }),
    records.createIndex({ SHIFT: 1, receivedAt: -1, id: -1 }, { name: 'idx_records_shift_receivedAt' }),
    records.createIndex({ StationID: 1 }, { name: 'idx_records_stationId' }),
    records.createIndex(
      { SHIFT: 1, StationID: 1, receivedAt: -1, id: -1 },
      { name: 'idx_records_shift_station_receivedAt' }
    ),
    farmers.createIndex({ id: 1 }, { unique: true, name: 'idx_farmers_id_unique' }),
    farmers.createIndex(
      { stationId: 1, farmerCode: 1 },
      { unique: true, name: 'idx_farmers_station_code_unique' }
    ),
    farmers.createIndex({ farmerName: 1 }, { name: 'idx_farmers_name' }),
    farmers.createIndex({ enable: 1 }, { name: 'idx_farmers_enable' }),
  ]);

  logger.info('Connected to MongoDB Atlas and verified indexes', {
    dbName: config.dbName,
  });

  return { client, db };
}

export async function checkMongoConnection(db: Db): Promise<{
  connected: boolean;
  latencyMs: number;
}> {
  const start = performance.now();
  try {
    await db.command({ ping: 1 });
    return {
      connected: true,
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
    };
  } catch (err) {
    logger.error('MongoDB health check failed', {
      errorMessage: err instanceof Error ? err.message : 'Unknown error',
    });
    return {
      connected: false,
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }
}
