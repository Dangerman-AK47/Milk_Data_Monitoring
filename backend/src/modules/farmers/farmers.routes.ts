import { Router, type RequestHandler } from 'express';
import type { FarmersController } from './farmers.controller.js';

export function createFarmersRouter(
  controller: FarmersController,
  middlewares: {
    readLimiter: RequestHandler;
    writeLimiter: RequestHandler;
  }
): Router {
  const router = Router();

  router.get('/', middlewares.readLimiter, controller.listFarmers);
  router.get('/export', middlewares.readLimiter, controller.exportFarmersCsv);
  router.post('/', middlewares.writeLimiter, controller.createFarmer);
  router.post('/import', middlewares.writeLimiter, controller.importFarmers);
  router.put('/:id', middlewares.writeLimiter, controller.updateFarmer);
  router.delete('/:id', middlewares.writeLimiter, controller.deleteFarmer);

  return router;
}
