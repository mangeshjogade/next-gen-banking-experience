import express, { type Express } from 'express';
import { version } from '@ngb/shared';

export function createApp(): Express {
  const app = express();
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, version });
  });
  return app;
}
