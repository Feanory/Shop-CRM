import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import express from 'express';
import { recognizeBodyErrors, recognizeBodyParser } from './recognize-body.js';

// Assumed exports: recognizeBodyParser = json({ limit: '14mb' }), recognizeBodyErrors = express error middleware.
// main.ts mounts both: app.use('/api/receipts/recognize', recognizeBodyParser, recognizeBodyErrors).

const TOO_LARGE = { statusCode: 413, message: 'Можна до 10 зображень або один PDF, разом до 10 МБ' };
const UNREADABLE = { message: 'Не вдалося прочитати запит' };

let server: Server | undefined;

afterEach(async () => {
  await new Promise<void>((resolve) => {
    if (!server) {
      resolve();
      return;
    }
    server.close(() => resolve());
  });
  server = undefined;
});

const start = async (extraBefore?: express.RequestHandler) => {
  const app = express();
  if (extraBefore) {
    app.use('/api/receipts/recognize', extraBefore);
  }
  app.use('/api/receipts/recognize', recognizeBodyParser, recognizeBodyErrors);
  app.post('/api/receipts/recognize', (req, res) => {
    res.json({ length: JSON.stringify(req.body).length });
  });
  app.use((error: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(500).json({ passedOn: error.message });
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => resolve());
  });
  const address = server!.address() as { port: number };
  return `http://localhost:${address.port}/api/receipts/recognize`;
};

const post = (url: string, body: string) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });

describe('recognize body parser', () => {
  it('AC-5: parses a JSON body of about 12 MB (above the global 100 KB limit)', async () => {
    const url = await start();
    const response = await post(url, JSON.stringify({ data: 'a'.repeat(12 * 1024 * 1024) }));
    expect(response.status).toBe(200);
  });

  it('AC-5: a body above 14 MB answers 413 with the owner text', async () => {
    const url = await start();
    const response = await post(url, JSON.stringify({ data: 'a'.repeat(15 * 1024 * 1024) }));
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual(TOO_LARGE);
  });

  it('invalid JSON answers 400 with the unreadable-request text', async () => {
    const url = await start();
    const response = await post(url, '{"supplierId": ');
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(UNREADABLE);
  });
});

describe('recognizeBodyErrors', () => {
  const run = (error: unknown) => {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const next = vi.fn();
    recognizeBodyErrors(error as Error, {} as express.Request, res as unknown as express.Response, next);
    return { res, next };
  };

  it('AC-5: entity.too.large becomes 413 JSON', () => {
    const { res, next } = run(Object.assign(new Error('too large'), { type: 'entity.too.large', status: 413 }));
    expect(res.status).toHaveBeenCalledWith(413);
    expect(res.json).toHaveBeenCalledWith(TOO_LARGE);
    expect(next).not.toHaveBeenCalled();
  });

  it('entity.parse.failed becomes 400 JSON', () => {
    const { res, next } = run(Object.assign(new SyntaxError('bad json'), { type: 'entity.parse.failed', status: 400 }));
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(UNREADABLE);
    expect(next).not.toHaveBeenCalled();
  });

  it('passes other errors on untouched', () => {
    const error = new Error('boom');
    const { res, next } = run(error);
    expect(next).toHaveBeenCalledWith(error);
    expect(res.status).not.toHaveBeenCalled();
    expect(res.json).not.toHaveBeenCalled();
  });

  it('passes other errors on through the express chain', async () => {
    const url = await start((_req, _res, next) => next(new Error('boom')));
    const response = await post(url, '{}');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ passedOn: 'boom' });
  });
});
