import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import type { Db } from 'mongodb';
import type pg from 'pg';
import type { AppConfig } from './config/env.js';
import { createRateLimiters } from './middleware/rateLimiter.js';
import { errorHandler, HttpError, notFoundHandler } from './middleware/errorHandler.js';
import { SseManager } from './modules/events/sse.manager.js';
import { createEventsRouter } from './modules/events/events.routes.js';
import { HealthController } from './modules/health/health.controller.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { RecordsRepository, type IRecordsRepository } from './modules/records/records.repository.js';
import { InMemoryRecordsRepository } from './modules/records/records.memory.repository.js';
import { MongoRecordsRepository } from './modules/records/records.mongo.repository.js';
import { RecordsService } from './modules/records/records.service.js';
import { RecordsController } from './modules/records/records.controller.js';
import { createRecordsRouter } from './modules/records/records.routes.js';
import { FarmersRepository, type IFarmersRepository } from './modules/farmers/farmers.repository.js';
import { InMemoryFarmersRepository } from './modules/farmers/farmers.memory.repository.js';
import { MongoFarmersRepository } from './modules/farmers/farmers.mongo.repository.js';
import { FarmersService } from './modules/farmers/farmers.service.js';
import { FarmersController } from './modules/farmers/farmers.controller.js';
import { createFarmersRouter } from './modules/farmers/farmers.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export interface AppDependencies {
  config: AppConfig;
  pool?: pg.Pool | null;
  mongoDb?: Db | null;
  sseManager?: SseManager;
}

function isSameOriginRequest(origin: string, hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host.toLowerCase() === hostHeader.toLowerCase();
  } catch {
    return false;
  }
}

export function createApp({
  config,
  pool = null,
  mongoDb = null,
  sseManager: injectedSse,
}: AppDependencies): {
  app: Express;
  sseManager: SseManager;
} {
  const app = express();
  const sseManager = injectedSse ?? new SseManager();

  if (config.trustProxy) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: config.serveFrontend ? false : undefined,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors((req, callback) => {
      const origin = req.header('Origin');
      // Allow requests with no Origin header (hardware devices, cURL, Postman, server-to-server)
      if (!origin) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type'],
        });
        return;
      }

      const isAllowed =
        config.corsOrigins.includes('*') ||
        config.corsOrigins.includes(origin) ||
        (config.serveFrontend && isSameOriginRequest(origin, req.header('Host')));

      if (isAllowed) {
        callback(null, {
          origin: true,
          methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type'],
        });
        return;
      }

      callback(new HttpError(403, 'Origin not allowed by CORS policy'));
    })
  );

  app.use('/api/v1/farmers/import', express.text({ type: ['text/csv', 'text/plain'], limit: '2mb' }));
  app.use('/api/v1/farmers/import', express.json({ limit: '2mb' }));
  app.use(express.json({ limit: '100kb' }));

  const { ingestLimiter, readLimiter } = createRateLimiters(config);

  let recordsRepository: IRecordsRepository;
  let farmersRepository: IFarmersRepository;
  if (config.dbClient === 'memory') {
    recordsRepository = new InMemoryRecordsRepository();
    farmersRepository = new InMemoryFarmersRepository(recordsRepository);
  } else if (config.dbClient === 'mongodb') {
    if (!mongoDb) {
      throw new Error('MongoDB instance is required when dbClient is mongodb');
    }
    recordsRepository = new MongoRecordsRepository(mongoDb);
    farmersRepository = new MongoFarmersRepository(mongoDb);
  } else {
    if (!pool) {
      throw new Error('PostgreSQL pool is required when dbClient is postgres');
    }
    recordsRepository = new RecordsRepository(pool);
    farmersRepository = new FarmersRepository(pool);
  }

  const recordsService = new RecordsService(recordsRepository, sseManager);
  const recordsController = new RecordsController(recordsService);
  const farmersService = new FarmersService(farmersRepository);
  const farmersController = new FarmersController(farmersService);
  const healthController = new HealthController(
    {
      client: config.dbClient,
      pool,
      mongoDb,
    },
    sseManager
  );

  app.use('/api/v1/health', createHealthRouter(healthController));
  app.use(
    '/api/v1/records',
    createRecordsRouter(recordsController, { ingestLimiter, readLimiter })
  );
  app.use(
    '/api/v1/farmers',
    createFarmersRouter(farmersController, { readLimiter, writeLimiter: ingestLimiter })
  );
  app.get('/api/v1/stations', readLimiter, recordsController.listStations);
  app.use('/api/v1/events', createEventsRouter(sseManager));

  app.use('/api', notFoundHandler);

  if (config.serveFrontend) {
    const frontendDistPath = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
    if (fs.existsSync(frontendDistPath)) {
      app.use(express.static(frontendDistPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(frontendDistPath, 'index.html'));
      });
    }
  } else {
    app.use(notFoundHandler);
  }

  app.use(errorHandler);

  return { app, sseManager };
}
