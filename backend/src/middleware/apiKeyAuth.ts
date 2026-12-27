import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AppConfig } from '../config/env.js';

function timingSafeCompare(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    // Compare against expectedBuf of equal length to avoid leaking length timing trivially
    crypto.timingSafeEqual(expectedBuf, expectedBuf);
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function createApiKeyMiddleware(authConfig: AppConfig['auth']) {
  return function apiKeyAuth(req: Request, res: Response, next: NextFunction): void {
    if (!authConfig.requireApiKey) {
      next();
      return;
    }

    if (authConfig.apiKeys.length === 0) {
      res.status(500).json({
        success: false,
        message: 'Server authentication is not properly configured',
      });
      return;
    }

    const headerValue = req.header('x-api-key');
    if (!headerValue) {
      res.status(401).json({
        success: false,
        message: 'Missing x-api-key header',
      });
      return;
    }

    const isValid = authConfig.apiKeys.some((validKey) => timingSafeCompare(headerValue, validKey));
    if (!isValid) {
      res.status(403).json({
        success: false,
        message: 'Invalid API key',
      });
      return;
    }

    next();
  };
}
