import { loadConfig } from './config/env.js';
import { connectMongo, type MongoConnection } from './db/mongo.js';
import { createPool, type DbPool } from './db/pool.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

async function startServer(): Promise<void> {
  const config = loadConfig();

  let pool: DbPool | null = null;
  let mongoConnection: MongoConnection | null = null;

  if (config.dbClient === 'mongodb') {
    mongoConnection = await connectMongo(config.mongo);
  } else if (config.dbClient === 'postgres') {
    pool = createPool(config.db);
  }

  const { app, sseManager } = createApp({
    config,
    pool,
    mongoDb: mongoConnection?.db ?? null,
  });

  const server = app.listen(config.port, config.host, () => {
    logger.info('Milk Data Monitoring API server started', {
      host: config.host,
      port: config.port,
      nodeEnv: config.nodeEnv,
      dbClient: config.dbClient,
      requireApiKey: config.auth.requireApiKey,
      serveFrontend: config.serveFrontend,
    });
  });

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    sseManager.closeAll();

    server.close(async () => {
      try {
        if (pool) {
          await pool.end();
        }
        if (mongoConnection) {
          await mongoConnection.client.close();
        }
        logger.info('Database connection closed. Shutdown complete.');
        process.exit(0);
      } catch (err) {
        logger.error('Error closing database connection', {
          errorMessage: err instanceof Error ? err.message : String(err),
        });
        process.exit(1);
      }
    });

    // Force exit if connections hang beyond 10 seconds
    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

startServer().catch((err) => {
  logger.error('Failed to start server', {
    errorMessage: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
