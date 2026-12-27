import type { Response } from 'express';
import type { MilkRecord } from '../records/records.types.js';
import { logger } from '../../utils/logger.js';

interface SseClient {
  id: string;
  res: Response;
  heartbeatTimer: NodeJS.Timeout;
}

export class SseManager {
  private readonly clients = new Map<string, SseClient>();
  private counter = 0;

  addClient(res: Response): string {
    const id = `sse_${++this.counter}_${Date.now()}`;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    res.write(`event: connected\ndata: ${JSON.stringify({ clientId: id, connectedAt: new Date().toISOString() })}\n\n`);

    const heartbeatTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: heartbeat ${Date.now()}\n\n`);
      }
    }, 25000);

    this.clients.set(id, { id, res, heartbeatTimer });
    logger.debug('SSE client connected', { clientId: id, totalClients: this.clients.size });

    return id;
  }

  removeClient(id: string): void {
    const client = this.clients.get(id);
    if (!client) return;
    clearInterval(client.heartbeatTimer);
    this.clients.delete(id);
    logger.debug('SSE client disconnected', { clientId: id, totalClients: this.clients.size });
  }

  broadcastRecordCreated(record: MilkRecord): void {
    if (this.clients.size === 0) return;

    const payload = `event: record:created\ndata: ${JSON.stringify(record)}\n\n`;
    for (const [id, client] of this.clients.entries()) {
      if (client.res.writableEnded) {
        this.removeClient(id);
        continue;
      }
      try {
        client.res.write(payload);
      } catch (err) {
        logger.warn('Failed to write SSE event to client', {
          clientId: id,
          errorMessage: err instanceof Error ? err.message : 'Unknown error',
        });
        this.removeClient(id);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }

  closeAll(): void {
    for (const [id, client] of this.clients.entries()) {
      clearInterval(client.heartbeatTimer);
      if (!client.res.writableEnded) {
        client.res.end();
      }
      this.clients.delete(id);
    }
  }
}
