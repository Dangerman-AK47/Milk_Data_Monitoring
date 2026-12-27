import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendRoot = path.resolve(__dirname, '..', '..');
const projectRoot = path.resolve(backendRoot, '..');

// Load from backend/.env first, then fallback to project root .env without overriding existing env vars
dotenv.config({ path: path.join(backendRoot, '.env') });
dotenv.config({ path: path.join(projectRoot, '.env') });

function parseBoolean(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value.toLowerCase() === 'true' || value === '1';
}

function parsePositiveInt(value: string | undefined, fallback: number): number {
  if (value === undefined || value === '') return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

export type DbClientType = 'postgres' | 'mongodb' | 'memory';

export interface AppConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  host: string;
  logLevel: string;
  trustProxy: boolean;
  serveFrontend: boolean;
  useInMemoryDb: boolean;
  dbClient: DbClientType;
  corsOrigins: string[];
  mongo: {
    uri?: string;
    dbName: string;
  };
  db: {
    connectionString?: string;
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
    ssl: boolean;
    max: number;
    idleTimeoutMillis: number;
    connectionTimeoutMillis: number;
  };
  auth: {
    requireApiKey: boolean;
    apiKeys: string[];
  };
  rateLimit: {
    windowMs: number;
    ingestMax: number;
    readMax: number;
  };
}

export function loadConfig(): AppConfig {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  const rawCors = process.env.CORS_ORIGIN || 'http://localhost:5173';
  const corsOrigins = rawCors
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (process.env.RENDER_EXTERNAL_URL) {
    corsOrigins.push(process.env.RENDER_EXTERNAL_URL.trim());
  }

  const rawKeys = process.env.API_KEY || process.env.API_KEYS || '';
  const apiKeys = rawKeys
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);

  const requireApiKey = parseBoolean(process.env.REQUIRE_API_KEY, true);
  const useInMemoryDb = parseBoolean(process.env.USE_IN_MEMORY_DB, false);

  if (useInMemoryDb && isProduction) {
    throw new Error('USE_IN_MEMORY_DB cannot be enabled in production');
  }

  const mongoUri = process.env.MONGODB_URI?.trim() || undefined;
  const mongoDbName = process.env.MONGODB_DB_NAME?.trim() || 'milk_monitoring';
  const explicitClient = process.env.DB_CLIENT?.trim().toLowerCase();

  let dbClient: DbClientType;
  if (useInMemoryDb) {
    dbClient = 'memory';
  } else if (explicitClient === 'mongodb' || explicitClient === 'postgres') {
    dbClient = explicitClient;
  } else if (mongoUri) {
    dbClient = 'mongodb';
  } else {
    dbClient = 'postgres';
  }

  if (dbClient === 'mongodb' && !mongoUri) {
    throw new Error('MONGODB_URI must be configured when using MongoDB Atlas (DB_CLIENT=mongodb)');
  }

  if (requireApiKey && apiKeys.length === 0 && isProduction) {
    throw new Error('API_KEY must be configured when REQUIRE_API_KEY=true in production');
  }

  return {
    nodeEnv,
    isProduction,
    port: parsePositiveInt(process.env.PORT, 5000),
    host: process.env.HOST || '0.0.0.0',
    logLevel: process.env.LOG_LEVEL || 'info',
    trustProxy: parseBoolean(process.env.TRUST_PROXY, false),
    serveFrontend: parseBoolean(process.env.SERVE_FRONTEND, isProduction),
    useInMemoryDb,
    dbClient,
    corsOrigins: Array.from(new Set(corsOrigins)),
    mongo: {
      uri: mongoUri,
      dbName: mongoDbName,
    },
    db: {
      connectionString: process.env.DATABASE_URL || undefined,
      host: process.env.PG_HOST || 'localhost',
      port: parsePositiveInt(process.env.PG_PORT, 5432),
      database: process.env.PG_DATABASE || 'milk_monitoring',
      user: process.env.PG_USER || 'postgres',
      password: process.env.PG_PASSWORD || '',
      ssl: parseBoolean(process.env.PG_SSL, false),
      max: parsePositiveInt(process.env.PG_POOL_MAX, 20),
      idleTimeoutMillis: parsePositiveInt(process.env.PG_IDLE_TIMEOUT_MS, 30000),
      connectionTimeoutMillis: parsePositiveInt(process.env.PG_CONNECTION_TIMEOUT_MS, 5000),
    },
    auth: {
      requireApiKey,
      apiKeys,
    },
    rateLimit: {
      windowMs: parsePositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 60000),
      ingestMax: parsePositiveInt(process.env.RATE_LIMIT_INGEST_MAX, 600),
      readMax: parsePositiveInt(process.env.RATE_LIMIT_READ_MAX, 300),
    },
  };
}
