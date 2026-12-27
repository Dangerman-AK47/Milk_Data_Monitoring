import { Router, type RequestHandler } from 'express';
import type { RecordsController } from './records.controller.js';

export function createRecordsRouter(
  controller: RecordsController,
  middlewares: {
    ingestLimiter: RequestHandler;
    readLimiter: RequestHandler;
  }
): Router {
  const router = Router();

  router.post(
    '/',
    middlewares.ingestLimiter,
    controller.createRecord
  );

  router.get('/', middlewares.readLimiter, controller.listRecords);
  router.get('/:id', middlewares.readLimiter, controller.getRecordById);

  return router;
}
