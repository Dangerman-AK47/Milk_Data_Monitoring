import { Router } from 'express';
import type { SseManager } from './sse.manager.js';

export function createEventsRouter(sseManager: SseManager): Router {
  const router = Router();

  router.get('/', (req, res) => {
    const clientId = sseManager.addClient(res);

    req.on('close', () => {
      sseManager.removeClient(clientId);
    });
  });

  return router;
}
