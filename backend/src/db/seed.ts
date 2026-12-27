import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../config/env.js';
import { connectMongo } from './mongo.js';
import { createPool } from './pool.js';
import { runMigrations } from './migrate.js';
import { MongoRecordsRepository } from '../modules/records/records.mongo.repository.js';
import type { MilkRecordInput } from '../modules/records/records.types.js';
import { logger } from '../utils/logger.js';

function buildSampleRecords(): Array<MilkRecordInput & { receivedAt: Date }> {
  const stations = ['STATION_001', 'STATION_002', 'STATION_NORTH_01', 'STATION_SOUTH_04', 'DAIRY_HUB_A'];
  const animals = ['C', 'B', 'M', 'A'] as const;
  const shifts = ['M', 'E'] as const;
  const fEntries = ['A', 'M'] as const;
  const baseTime = Date.now() - 1000 * 60 * 120;

  const list: Array<MilkRecordInput & { receivedAt: Date }> = [];
  for (let i = 0; i < 36; i++) {
    const srno = 1001 + i;
    const idno = 200 + (i % 15);
    const shift = shifts[i % 2];
    const hour = shift === 'M' ? 6 + (i % 5) : 16 + (i % 5);
    const minute = (i * 7) % 60;
    const receivedAt = new Date(baseTime + i * 1000 * 60 * 3);
    const dateStr = receivedAt.toISOString().slice(0, 10);
    const time = `${dateStr} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const animal = animals[i % animals.length];
    const recordType = (i % 3) + 1;
    const fatVal = Number((3.4 + (i % 18) * 0.25).toFixed(2));
    const fEntry = fEntries[i % 3 === 0 ? 1 : 0];
    const snfVal = Number((8.1 + (i % 12) * 0.12).toFixed(2));
    const clrVal = Number((26.5 + (i % 10) * 0.45).toFixed(2));
    const water = i % 7 === 0 ? (i % 4) + 1 : 0;
    const ltr = Number((6.5 + (i % 20) * 1.35).toFixed(2));
    const rate = Number((38.0 + fatVal * 2.1).toFixed(2));
    const rs = Number((ltr * rate).toFixed(2));
    const protine = Number((3.1 + (i % 9) * 0.08).toFixed(2));
    const lacto = Number((4.45 + (i % 8) * 0.07).toFixed(2));
    const stationId = stations[i % stations.length];

    list.push({
      SRNO: srno,
      IDNO: idno,
      TIME: time,
      SHIFT: shift,
      Animal: animal,
      RecordType: recordType,
      FatVal: fatVal,
      FEntry: fEntry,
      SnfVal: snfVal,
      ClrVal: clrVal,
      Water: water,
      Ltr: ltr,
      Rate: rate,
      Rs: rs,
      Protine: protine,
      Lacto: lacto,
      StationID: stationId,
      receivedAt,
    });
  }
  return list;
}

/**
 * Development/demo sample data seeder.
 * Guarded against NODE_ENV=production so fake data is never inserted in production.
 */
async function seedDevelopmentData(): Promise<void> {
  const config = loadConfig();
  if (config.isProduction) {
    throw new Error('Refusing to run sample seed script in production environment.');
  }

  const samples = buildSampleRecords();

  if (config.dbClient === 'mongodb') {
    const mongo = await connectMongo(config.mongo);
    try {
      const count = await mongo.db.collection('records').countDocuments();
      if (count > 0) {
        logger.info('MongoDB already contains records; skipping sample seed.');
        return;
      }
      const repo = new MongoRecordsRepository(mongo.db);
      for (const sample of samples) {
        const { receivedAt: _receivedAt, ...input } = sample;
        await repo.insert(input);
      }
      logger.info(`Inserted ${samples.length} development sample records into MongoDB.`);
    } finally {
      await mongo.client.close();
    }
    return;
  }

  const pool = createPool(config.db);
  try {
    await runMigrations(pool);

    const existing = await pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM records');
    if (Number.parseInt(existing.rows[0]?.count || '0', 10) > 0) {
      logger.info('Database already contains records; skipping sample seed.');
      return;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const s of samples) {
        await client.query(
          `INSERT INTO records (
            srno, idno, time, shift, animal, record_type,
            fat_val, f_entry, snf_val, clr_val, water,
            ltr, rate, rs, protine, lacto, station_id, received_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, $11,
            $12, $13, $14, $15, $16, $17, $18
          )`,
          [
            s.SRNO, s.IDNO, s.TIME, s.SHIFT, s.Animal, s.RecordType,
            s.FatVal, s.FEntry, s.SnfVal, s.ClrVal, s.Water,
            s.Ltr, s.Rate, s.Rs, s.Protine, s.Lacto, s.StationID, s.receivedAt,
          ]
        );
      }
      await client.query('COMMIT');
      logger.info(`Inserted ${samples.length} development sample records into PostgreSQL.`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  seedDevelopmentData().catch((err) => {
    logger.error('Sample seed failed', {
      errorMessage: err instanceof Error ? err.message : String(err),
    });
    process.exitCode = 1;
  });
}
