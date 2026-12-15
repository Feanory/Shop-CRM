import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../app.module.js';
import { configureApp } from '../../app-setup.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { SESSION_COOKIE } from '../../auth/session-cookie.js';
import { SessionsService } from '../../auth/sessions.service.js';
import { GEMINI_CLIENT } from '../../report-questions/gemini-client.js';
import { createTestPrisma, truncateAllTables } from '../../test/test-database.js';
import { SAMPLE_HEADER, SAMPLE_LINES } from './sample-lines.fixture.js';

// The test mounts the express pieces the way main.ts must:
//   app.use('/api/receipts/recognize', recognizeBodyParser, recognizeBodyErrors)
// before init, with Nest's default body parser still on (as NestFactory.create in main.ts).

const MCP_TOKEN = 'm'.repeat(40);
const SUPPLIER_REQUIRED_BODY = {
  statusCode: 400,
  error: 'Bad Request',
  code: 'SUPPLIER_REQUIRED',
  message: 'Choose a supplier',
};

const createInteraction = vi.fn(async () => ({
  steps: [
    { type: 'user_input', content: [] },
    {
      type: 'model_output',
      content: [{ type: 'text', text: JSON.stringify({ header: SAMPLE_HEADER, lines: SAMPLE_LINES }) }],
    },
  ],
}));
const fakeGemini = { models: ['fake-model'], createInteraction };

describe('POST /api/receipts/recognize (PostgreSQL, real app)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  let ownerCookie: string;
  let sellerCookie: string;
  let supplierId: number;
  let archivedSupplierId: number;

  const png = { mimeType: 'image/png', data: Buffer.from('fake image').toString('base64') };

  const post = (path: string, body: unknown, headers: Record<string, string> = {}) =>
    fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'crm', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });

  const request = (overrides: Record<string, unknown> = {}) => ({
    supplierId,
    rate: '41,50',
    delivery: '20',
    files: [png],
    ...overrides,
  });

  const countRows = async () => ({
    receipts: await prisma.receipt.count(),
    products: await prisma.product.count(),
    movements: await prisma.stockMovement.count(),
    matches: await prisma.supplierItemMatch.count(),
    translations: await prisma.productTypeTranslation.count(),
  });

  beforeAll(async () => {
    process.env.MCP_API_TOKEN = MCP_TOKEN;
    // The app creates the first owner on start when the database has no users; CI has no .env.
    process.env.OWNER_LOGIN = 'int-owner';
    process.env.OWNER_PASSWORD = 'int-owner-password';
    prisma = createTestPrisma();
    await prisma.$connect();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(GEMINI_CLIENT)
      .useValue(fakeGemini)
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    configureApp(app);
    await app.listen(0);
    baseUrl = (await app.getUrl()).replace('[::1]', 'localhost');
  });

  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    createInteraction.mockClear();
    await truncateAllTables(prisma);
    const sessions = app.get(SessionsService);
    const user = (login: string, role: 'OWNER' | 'SELLER') =>
      prisma.user.create({
        data: { login, name: login, nameKey: login, passwordHash: 'scrypt$32768$8$1$salt$hash', role },
      });
    const owner = await user('owner', 'OWNER');
    const seller = await user('seller', 'SELLER');
    ownerCookie = `${SESSION_COOKIE}=${await sessions.create(owner.id)}`;
    sellerCookie = `${SESSION_COOKIE}=${await sessions.create(seller.id)}`;
    supplierId = (await prisma.supplier.create({ data: { name: 'BBW' } })).id;
    archivedSupplierId = (await prisma.supplier.create({ data: { name: 'Old', isActive: false } })).id;
  });

  it('AC-2: the owner gets 200 with the cost prices for the 16 sample lines (delivery 20, rate "41,50")', async () => {
    const before = await countRows();

    const response = await post('/api/receipts/recognize', request(), { Cookie: ownerCookie });

    expect(response.status).toBe(200);
    const body = (await response.json()) as { lines: { itemNo: string; unitCost: string }[] };
    expect(body.lines).toHaveLength(16);
    const cost = (itemNo: string) => body.lines.find((line) => line.itemNo === itemNo)?.unitCost;
    expect(cost('028000966')).toBe('266.86');
    expect(cost('028004921')).toBe('40.82');
    expect(createInteraction).toHaveBeenCalledTimes(1);
    expect(await countRows()).toEqual(before);
  });

  it('AC-24: the 200 body has rate and delivery as strings, no note, and coded warnings', async () => {
    const response = await post('/api/receipts/recognize', request({ rate: '41,25', delivery: '12' }), {
      Cookie: ownerCookie,
    });

    expect(response.status).toBe(200);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.rate).toBe('41.25');
    expect(body.delivery).toBe('12.00');
    expect(body).not.toHaveProperty('note');
    expect(Object.keys(body).sort()).toEqual(
      ['brand', 'delivery', 'expectedTotal', 'invoiceNumber', 'lines', 'linesSubtotal', 'rate', 'warnings'].sort(),
    );
    expect(body.warnings).toEqual([]);
  });

  it('AC-20: a subtotal mismatch comes as a coded warning with params', async () => {
    createInteraction.mockResolvedValueOnce({
      steps: [
        { type: 'user_input', content: [] },
        {
          type: 'model_output',
          content: [
            {
              type: 'text',
              text: JSON.stringify({ header: { ...SAMPLE_HEADER, subtotal: '100.00' }, lines: SAMPLE_LINES }),
            },
          ],
        },
      ],
    });

    const response = await post('/api/receipts/recognize', request(), { Cookie: ownerCookie });

    expect(response.status).toBe(200);
    const body = (await response.json()) as { warnings: unknown[] };
    expect(body.warnings).toEqual([{ code: 'SUBTOTAL_MISMATCH', params: { linesSum: '88.35', subtotal: '100.00' } }]);
  });

  it('AC-2: a seller gets 403 and Gemini is not called', async () => {
    const response = await post('/api/receipts/recognize', request(), { Cookie: sellerCookie });
    expect(response.status).toBe(403);
    expect(createInteraction).not.toHaveBeenCalled();
  });

  it('AC-2: an MCP token gets 403 and Gemini is not called', async () => {
    const response = await post('/api/receipts/recognize', request(), { 'X-Api-Token': MCP_TOKEN });
    expect(response.status).toBe(403);
    expect(createInteraction).not.toHaveBeenCalled();
  });

  it('without a login the route answers 401', async () => {
    const response = await post('/api/receipts/recognize', request());
    expect(response.status).toBe(401);
  });

  it('AC-4: an archived supplier gives 400 SUPPLIER_REQUIRED', async () => {
    const response = await post('/api/receipts/recognize', request({ supplierId: archivedSupplierId }), {
      Cookie: ownerCookie,
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(SUPPLIER_REQUIRED_BODY);
    expect(createInteraction).not.toHaveBeenCalled();
  });

  it('AC-4: a supplier that does not exist gives 400 SUPPLIER_REQUIRED', async () => {
    const response = await post('/api/receipts/recognize', request({ supplierId: 99999 }), { Cookie: ownerCookie });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual(SUPPLIER_REQUIRED_BODY);
  });

  it('AC-15: a bad rate gives 400 RATE_INVALID with the coded item', async () => {
    const response = await post('/api/receipts/recognize', request({ rate: '0' }), { Cookie: ownerCookie });
    expect(response.status).toBe(400);
    const message = 'Rate must be a number from 0.0001 to 1000, at most 4 decimals';
    expect(await response.json()).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'RATE_INVALID',
      message: [message],
      errors: [{ code: 'RATE_INVALID', message }],
    });
  });

  it('AC-5: a body of about 15 MB gives 413 with the owner text', async () => {
    const big = request({ files: [{ mimeType: 'image/png', data: 'A'.repeat(15 * 1024 * 1024) }] });
    const response = await post('/api/receipts/recognize', big, { Cookie: ownerCookie });
    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      statusCode: 413,
      error: 'Payload Too Large',
      code: 'BODY_TOO_LARGE',
      message: 'Up to 10 images or one PDF, 10 MB in total',
    });
    expect(createInteraction).not.toHaveBeenCalled();
  });

  it('AC-5: a body of about 12 MB base64 (about 9 MB of files) passes the parser', async () => {
    const files = [{ mimeType: 'image/png', data: Buffer.alloc(9 * 1024 * 1024, 1).toString('base64') }];
    const response = await post('/api/receipts/recognize', request({ files }), { Cookie: ownerCookie });
    expect(response.status).toBe(200);
  });

  it('invalid JSON gives 400 BODY_UNREADABLE', async () => {
    const response = await post('/api/receipts/recognize', '{"supplierId":', { Cookie: ownerCookie });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      code: 'BODY_UNREADABLE',
      message: 'Could not read the request',
    });
  });

  it('another route with a 200 KB body still gives 413 (the global 100 KB limit is not widened)', async () => {
    const response = await post('/api/receipts', { note: 'a'.repeat(200 * 1024) }, { Cookie: ownerCookie });
    expect(response.status).toBe(413);
  });

  it('nothing is written to the database by any of the requests', async () => {
    const before = await countRows();
    await post('/api/receipts/recognize', request(), { Cookie: ownerCookie });
    await post('/api/receipts/recognize', request({ supplierId: archivedSupplierId }), { Cookie: ownerCookie });
    expect(await countRows()).toEqual(before);
  });
});
