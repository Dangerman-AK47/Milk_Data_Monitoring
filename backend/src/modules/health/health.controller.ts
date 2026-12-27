import type { Request, Response } from 'express';
import type { Db } from 'mongodb';
import type pg from 'pg';
import { checkMongoConnection } from '../../db/mongo.js';
import { checkDatabaseConnection } from '../../db/pool.js';
import type { SseManager } from '../events/sse.manager.js';

export interface HealthDbTarget {
  client: 'postgres' | 'mongodb' | 'memory';
  pool?: pg.Pool | null;
  mongoDb?: Db | null;
}

export class HealthController {
  constructor(
    private readonly dbTarget: HealthDbTarget,
    private readonly sseManager: SseManager
  ) {}

  getHealth = async (_req: Request, res: Response): Promise<void> => {
    if (this.dbTarget.client === 'memory') {
      res.status(200).json({
        success: true,
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptimeSeconds: Math.floor(process.uptime()),
        services: {
          api: { status: 'up' },
          database: { status: 'in-memory', provider: 'memory', latencyMs: 0 },
          realtime: { activeClients: this.sseManager.getClientCount() },
        },
      });
      return;
    }

    const dbStatus =
      this.dbTarget.client === 'mongodb' && this.dbTarget.mongoDb
        ? await checkMongoConnection(this.dbTarget.mongoDb)
        : this.dbTarget.pool
          ? await checkDatabaseConnection(this.dbTarget.pool)
          : { connected: false, latencyMs: 0 };

    const statusCode = dbStatus.connected ? 200 : 503;

    res.status(statusCode).json({
      success: dbStatus.connected,
      status: dbStatus.connected ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      services: {
        api: {
          status: 'up',
        },
        database: {
          status: dbStatus.connected ? 'connected' : 'disconnected',
          provider: this.dbTarget.client,
          latencyMs: dbStatus.latencyMs,
        },
        realtime: {
          activeClients: this.sseManager.getClientCount(),
        },
      },
    });
  };
}
