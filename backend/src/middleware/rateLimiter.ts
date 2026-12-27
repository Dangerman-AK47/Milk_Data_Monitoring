import rateLimit from 'express-rate-limit';
import type { AppConfig } from '../config/env.js';

export function createRateLimiters(config: AppConfig) {
  const isTest = config.nodeEnv === 'test';

  const ingestLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.ingestMax,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
    message: {
      success: false,
      message: 'Too many incoming data requests. Please slow down and retry shortly.',
    },
  });

  const readLimiter = rateLimit({
    windowMs: config.rateLimit.windowMs,
    max: config.rateLimit.readMax,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => isTest,
    message: {
      success: false,
      message: 'Too many requests. Please try again in a moment.',
    },
  });

  return { ingestLimiter, readLimiter };
}
