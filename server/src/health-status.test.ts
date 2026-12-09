import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import { createApp } from './app.js';

describe('GET /api/health status', () => {
  it('responds 200 with a JSON body', async () => {
    const server = createApp().listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toMatch(/application\/json/);
    } finally {
      server.close();
    }
  });

  it('does not answer POST /api/health (negative check)', async () => {
    const server = createApp().listen(0);
    try {
      const { port } = server.address() as AddressInfo;
      const res = await fetch(`http://127.0.0.1:${port}/api/health`, { method: 'POST' });
      expect(res.status).not.toBe(200);
    } finally {
      server.close();
    }
  });
});
