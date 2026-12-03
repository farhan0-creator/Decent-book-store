import type { Response } from 'express';
import { db } from './db.ts';

export interface LiveActivityEvent {
  id: string;
  type: string;
  title: string;
  actor: string;
  detail: string;
  createdAt: string;
}

const sseClients = new Set<Response>();
const recentEvents: LiveActivityEvent[] = [];

export function addSseClient(res: Response) {
  sseClients.add(res);
  res.on('close', () => {
    sseClients.delete(res);
  });
}

export function emitLiveActivity(event: Omit<LiveActivityEvent, 'id' | 'createdAt'>) {
  const fullEvent: LiveActivityEvent = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    ...event,
  };

  recentEvents.unshift(fullEvent);
  if (recentEvents.length > 50) {
    recentEvents.length = 50;
  }

  const payload = `data: ${JSON.stringify(fullEvent)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(payload);
    } catch {
      sseClients.delete(client);
    }
  }
}

export function getRecentLiveEvents(): LiveActivityEvent[] {
  return recentEvents;
}

export function createAdminNotification(type: string, title: string, message: string) {
  db.prepare(
    `INSERT INTO admin_notifications (type, title, message) VALUES (?, ?, ?)`
  ).run(type, title, message);
}
