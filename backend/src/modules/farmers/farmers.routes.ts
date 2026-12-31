import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import multer, { MulterError } from 'multer';
import type { FarmersController } from './farmers.controller.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 2 * 1024 * 1024,
    files: 1,
  },
});

function handleFileUpload(req: Request, res: Response, next: NextFunction): void {
  const contentType = req.header('content-type') || '';
  if (!contentType.toLowerCase().includes('multipart/form-data')) {
    next();
    return;
  }

  upload.any()(req, res, (err: unknown) => {
    if (err instanceof MulterError) {
      res.status(400).json({
        success: false,
        message:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Uploaded file exceeds the 2 MB maximum size limit'
            : `File upload error: ${err.message}`,
      });
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
}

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
  router.post('/import', middlewares.writeLimiter, handleFileUpload, controller.importFarmers);
  router.put('/:id', middlewares.writeLimiter, controller.updateFarmer);
  router.delete('/:id', middlewares.writeLimiter, controller.deleteFarmer);

  return router;
}
