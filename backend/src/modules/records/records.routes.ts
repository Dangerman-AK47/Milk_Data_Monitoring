import { Router, type RequestHandler } from 'express';
import type { RecordsController } from './records.controller.js';

export function createRecordsRouter(
  controller: RecordsController,
  middlewares: {
    apiKeyAuth: RequestHandler;
    ingestLimiter: RequestHandler;
    readLimiter: RequestHandler;
  }
): Router {
  const router = Router();

  router.post(
    '/',
    middlewares.ingestLimiter,
    middlewares.apiKeyAuth,
    controller.createRecord
  );

  router.get('/', middlewares.readLimiter, controller.listRecords);
  router.get('/:id', middlewares.readLimiter, controller.getRecordById);

  return router;
}
