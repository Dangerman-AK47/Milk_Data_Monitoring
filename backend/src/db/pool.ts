import pg from 'pg';
import type { AppConfig } from '../config/env.js';
import { logger } from '../utils/logger.js';

const { Pool } = pg;

export type DbPool = pg.Pool;

export function createPool(config: AppConfig['db']): pg.Pool {
  const poolConfig: pg.PoolConfig = config.connectionString
    ? {
        connectionString: config.connectionString,
        ssl: config.ssl ? { rejectUnauthorized: false } : false,
        max: config.max,
        idleTimeoutMillis: config.idleTimeoutMillis,
        connectionTimeoutMillis: config.connectionTimeoutMillis,
      }
    : {
        host: config.host,
        port: config.port,
        database: config.database,
        user: config.user,
        password: config.password,
        ssl: config.ssl ? { rejectUnauthorized: false } : false,
        max: config.max,
        idleTimeoutMillis: config.idleTimeoutMillis,
        connectionTimeoutMillis: config.connectionTimeoutMillis,
      };

  const pool = new Pool(poolConfig);

  pool.on('error', (err) => {
    logger.error('Unexpected PostgreSQL idle client error', {
      errorName: err.name,
      errorMessage: err.message,
    });
  });

  return pool;
}

export async function checkDatabaseConnection(pool: pg.Pool): Promise<{
  connected: boolean;
  latencyMs: number;
}> {
  const start = performance.now();
  try {
    await pool.query('SELECT 1');
    return {
      connected: true,
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
    };
  } catch (err) {
    logger.error('Database health check failed', {
      errorMessage: err instanceof Error ? err.message : 'Unknown error',
    });
    return {
      connected: false,
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
    };
  }
}
