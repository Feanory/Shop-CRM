/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, it, expect, vi } from 'vitest';
import type { ApiErrorCode } from '@crm/shared';
import { Prisma } from '../../generated/prisma/client.js';
import { expectCoded } from '../../test/expect-coded.js';
import { GeminiError, type GeminiErrorKind } from '../../report-questions/gemini-errors.js';
import { InvoiceRecognitionService } from './invoice-recognition.service.js';
import { RECOGNITION_RESPONSE_FORMAT, buildRecognitionInput } from './recognition-request.js';
import { INVOICE_SYSTEM_INSTRUCTION } from './system-instruction.js';
import { SAMPLE_HEADER, SAMPLE_LINES } from './sample-lines.fixture.js';

const FILES = [
  { mimeType: 'image/png', data: 'AAAA' },
  { mimeType: 'image/png', data: 'BBBB' },
];

const modelSteps = (lines: unknown[], header: unknown = SAMPLE_HEADER) => [
  { type: 'user_input', content: [] },
  { type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ header, lines }) }] },
];

const product = (id: number, name: string) => ({ id, name, sku: `SKU-${id}` });

const notFoundMatch = () => ({ status: 'notFound', product: null, candidates: [] });

const setup = (options: { models?: string[]; lines?: unknown[]; header?: unknown } = {}) => {
  const lines = options.lines ?? SAMPLE_LINES;
  const client = {
    models: options.models ?? ['model-main', 'model-fallback'],
    createInteraction: vi.fn().mockResolvedValue({ steps: modelSteps(lines, options.header) }),
  };
  const repository = {
    matchLines: vi.fn<(supplierId: number, parsed: any[]) => Promise<any[]>>(async (_supplierId, parsed) =>
      parsed.map(notFoundMatch),
    ),
  };
  const service = new InvoiceRecognitionService(client as never, repository as never);
  const run = (overrides: Record<string, unknown> = {}) =>
    service.recognize({
      supplierId: 3,
      rate: new Prisma.Decimal('41.50'),
      delivery: new Prisma.Decimal('20.00'),
      files: FILES,
      ...overrides,
    } as never);
  return { client, repository, service, run };
};

describe('InvoiceRecognitionService.recognize: response', () => {
  it('AC-7: returns the invoice number, brand, rate, delivery, totals and all 16 sample lines in order', async () => {
    const { run } = setup({ header: { ...SAMPLE_HEADER, orderNumber: 'BBW1234567' } });

    const result = await run();

    expect(result.invoiceNumber).toBe('BBW1234567');
    expect(result.brand).toBe('Bath & Body Works');
    expect(result.rate).toBe('41.50');
    expect(result.delivery).toBe('20.00');
    expect(result).not.toHaveProperty('note');
    expect(result.linesSubtotal).toBe('88.35');
    expect(result.expectedTotal).toBe('4496.53');
    expect(result.warnings).toEqual([]);
    expect(result.lines).toHaveLength(16);
    expect(result.lines.map((line) => line.itemNo)).toEqual(SAMPLE_LINES.map((line) => line.itemNo));
  });

  it('AC-7: each line has the contract fields with unit costs as two-decimal strings', async () => {
    const { run } = setup();

    const result = await run();

    expect(result.lines[6]).toEqual({
      itemNo: '028004921',
      scent: 'Mahogany Teakwood',
      type: 'PocketBac Hand Sanitizer',
      typeUk: null,
      quantity: 5,
      unitCost: '40.82',
      status: 'notFound',
      product: null,
      candidates: [],
    });
    expect(result.lines[7].unitCost).toBe('266.86');
  });

  it('AC-7: accepts rate and delivery as strings with a comma', async () => {
    const { run } = setup();

    const result = await run({ rate: '41,50', delivery: '20.00' });

    expect(result.expectedTotal).toBe('4496.53');
    expect(result.rate).toBe('41.50');
    expect(result.delivery).toBe('20.00');
  });

  it.each([
    ['41.25', '41.25'],
    ['41,25', '41.25'],
    ['41.2', '41.20'],
    ['41', '41.00'],
    ['41.1234', '41.1234'],
    ['0,0001', '0.0001'],
  ])('AC-24: rate input %s is returned as %s', async (input, expected) => {
    const { run } = setup();

    expect((await run({ rate: input })).rate).toBe(expected);
  });

  it('AC-24: a Decimal rate is returned with 2 to 4 decimals', async () => {
    const { run } = setup();

    expect((await run({ rate: new Prisma.Decimal('41.5') })).rate).toBe('41.50');
  });

  it('AC-24: delivery is returned with two decimals', async () => {
    const { run } = setup();

    expect((await run({ delivery: '12' })).delivery).toBe('12.00');
    expect((await run({ delivery: '12,5' })).delivery).toBe('12.50');
  });

  it('AC-7: a missing delivery counts as zero', async () => {
    const { run } = setup();

    const result = await run({ delivery: undefined });

    expect(result.delivery).toBe('0.00');
    expect(result.lines[7].unitCost).toBe('217.60');
  });

  it('AC-7: puts warnings from the invoice costs into the response', async () => {
    const { run } = setup({ header: { ...SAMPLE_HEADER, subtotal: '100.00' } });

    const result = await run();

    expect(result.warnings).toEqual([{ code: 'SUBTOTAL_MISMATCH', params: { linesSum: '88.35', subtotal: '100.00' } }]);
  });

  it('AC-7: removes a line that Gemini returned twice from overlapping images', async () => {
    const duplicate = { ...SAMPLE_LINES[0], image: 1 };
    const { run, repository } = setup({ lines: [...SAMPLE_LINES.slice(0, 4), duplicate, ...SAMPLE_LINES.slice(4)] });

    const result = await run();

    expect(result.lines).toHaveLength(16);
    expect(result.linesSubtotal).toBe('88.35');
    expect(repository.matchLines.mock.calls[0][1]).toHaveLength(16);
  });

  it('AC-7: matches the deduplicated lines for the given supplier', async () => {
    const { run, repository } = setup();

    await run({ supplierId: 7 });

    expect(repository.matchLines).toHaveBeenCalledTimes(1);
    expect(repository.matchLines.mock.calls[0][0]).toBe(7);
    expect(repository.matchLines.mock.calls[0][1].map((line) => line.itemNo)).toEqual(
      SAMPLE_LINES.map((line) => line.itemNo),
    );
  });

  it('AC-7: copies status, product and candidates from the matching result', async () => {
    const { run, repository } = setup();
    const remembered = product(41, 'Антисептик Mahogany Teakwood');
    const options = [product(1, 'A'), product(2, 'B')];
    repository.matchLines.mockImplementation(async (_id, parsed) =>
      parsed.map((_line, index) => {
        if (index === 0) return { status: 'memory', product: remembered, candidates: [] };
        if (index === 1) return { status: 'check', product: null, candidates: options };
        return notFoundMatch();
      }),
    );

    const result = await run();

    expect(result.lines[0]).toMatchObject({ status: 'memory', product: remembered, candidates: [] });
    expect(result.lines[1]).toMatchObject({ status: 'check', product: null, candidates: options });
    expect(result.lines[2]).toMatchObject({ status: 'notFound', product: null, candidates: [] });
  });

  it('AC-7: typeUk comes from the matching result (translation memory) when present', async () => {
    const { run, repository } = setup();
    repository.matchLines.mockImplementation(async (_id, parsed) =>
      parsed.map((_line, index) => ({ ...notFoundMatch(), typeUk: index === 1 ? 'Антисептик' : null })),
    );

    const result = await run();

    expect(result.lines[1].typeUk).toBe('Антисептик');
  });

  it('AC-7: typeUk falls back to the one from Gemini when matching gives none', async () => {
    const lines = [{ ...SAMPLE_LINES[0], typeUk: 'Тримач' }];
    const { run, repository } = setup({ lines });
    repository.matchLines.mockImplementation(async (_id, parsed) =>
      parsed.map(() => ({ ...notFoundMatch(), typeUk: null })),
    );

    const result = await run();

    expect(result.lines[0].typeUk).toBe('Тримач');
  });

  it('only whitelisted fields leave the service: no raw text, recipient or image data', async () => {
    const header = { ...SAMPLE_HEADER, recipient: 'Іван Петренко', address: 'Київ, вул. Тестова 1' };
    const lines = [{ ...SAMPLE_LINES[0], recipient: 'Іван Петренко', raw: 'secret' }];
    const { run } = setup({ lines, header });

    const result = await run();
    const json = JSON.stringify(result);

    expect(Object.keys(result).sort()).toEqual(
      ['brand', 'delivery', 'expectedTotal', 'invoiceNumber', 'lines', 'linesSubtotal', 'rate', 'warnings'].sort(),
    );
    expect(Object.keys(result.lines[0]).sort()).toEqual(
      ['candidates', 'itemNo', 'quantity', 'product', 'scent', 'status', 'type', 'typeUk', 'unitCost'].sort(),
    );
    expect(json).not.toContain('Петренко');
    expect(json).not.toContain('Тестова');
    expect(json).not.toContain('secret');
    expect(json).not.toContain('AAAA');
  });

  it('truncates invoiceNumber and brand to 100 characters', async () => {
    const { run } = setup({ header: { ...SAMPLE_HEADER, orderNumber: 'N'.repeat(150), brand: 'B'.repeat(150) } });

    const result = await run();

    expect(result.invoiceNumber).toHaveLength(100);
    expect(result.brand).toHaveLength(100);
  });
});

describe('InvoiceRecognitionService.recognize: Gemini request', () => {
  it('AC-34: sends the files in memory through the client with the schema, system instruction and no tools', async () => {
    const { run, client } = setup();

    await run();

    expect(client.createInteraction).toHaveBeenCalledTimes(1);
    const params = client.createInteraction.mock.calls[0][0];
    expect(params.model).toBe('model-main');
    expect(params.input).toEqual(buildRecognitionInput(FILES));
    expect(params.responseFormat).toEqual(RECOGNITION_RESPONSE_FORMAT);
    expect(params.systemInstruction).toBe(INVOICE_SYSTEM_INSTRUCTION);
    expect(params.tools).toEqual([]);
    expect(params.signal).toBeInstanceOf(AbortSignal);
  });

  it('AC-31: tries the next model when the first fails with a fallbackMayHelp error', async () => {
    const { run, client } = setup();
    client.createInteraction
      .mockRejectedValueOnce(new GeminiError('AI_RATE_LIMITED', { kind: 'overloaded', fallbackMayHelp: true }))
      .mockResolvedValueOnce({ steps: modelSteps(SAMPLE_LINES) });

    const result = await run();

    expect(client.createInteraction.mock.calls.map((call) => call[0].model)).toEqual(['model-main', 'model-fallback']);
    expect(result.lines).toHaveLength(16);
  });

  it('AC-31: both models share one AbortSignal', async () => {
    const { run, client } = setup();
    client.createInteraction
      .mockRejectedValueOnce(new GeminiError('AI_UNAVAILABLE', { kind: 'overloaded', fallbackMayHelp: true }))
      .mockResolvedValueOnce({ steps: modelSteps(SAMPLE_LINES) });

    await run();

    const first = client.createInteraction.mock.calls[0][0].signal;
    const second = client.createInteraction.mock.calls[1][0].signal;
    expect(first).toBe(second);
    expect(first.aborted).toBe(false);
  });

  it('AC-31: the shared signal aborts after 90 seconds', async () => {
    vi.useFakeTimers();
    try {
      const { run, client } = setup();
      await run();
      const signal: AbortSignal = client.createInteraction.mock.calls[0][0].signal;

      expect(signal.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(89_000);
      expect(signal.aborted).toBe(false);
      await vi.advanceTimersByTimeAsync(1_500);
      expect(signal.aborted).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('AC-31: does not try the next model when fallbackMayHelp is false', async () => {
    const { run, client } = setup();
    client.createInteraction.mockRejectedValue(
      new GeminiError('AI_REQUEST_REJECTED', { kind: 'rejected', fallbackMayHelp: false }),
    );

    await expectCoded(() => run(), 'RECOGNITION_FAILED');

    expect(client.createInteraction).toHaveBeenCalledTimes(1);
  });

  it('AC-31: does not try another model when only one model is configured', async () => {
    const { run, client } = setup({ models: ['only-model'] });
    client.createInteraction.mockRejectedValue(
      new GeminiError('AI_RATE_LIMITED', { kind: 'overloaded', fallbackMayHelp: true }),
    );

    await expectCoded(() => run(), 'AI_OVERLOADED');

    expect(client.createInteraction).toHaveBeenCalledTimes(1);
  });

  it('AC-31: when the last model fails too, the error of the last model is mapped', async () => {
    const { run, client } = setup();
    client.createInteraction
      .mockRejectedValueOnce(new GeminiError('AI_RATE_LIMITED', { kind: 'overloaded', fallbackMayHelp: true }))
      .mockRejectedValueOnce(new GeminiError('AI_UNAVAILABLE', { kind: 'overloaded', fallbackMayHelp: true }));

    await expectCoded(() => run(), 'AI_OVERLOADED');

    expect(client.createInteraction).toHaveBeenCalledTimes(2);
  });

  it('AC-31: a timeout (overloaded error from the client) gives 503', async () => {
    const { run, client } = setup({ models: ['only-model'] });
    client.createInteraction.mockRejectedValue(new GeminiError('AI_UNAVAILABLE', { kind: 'overloaded' }));

    await expectCoded(() => run(), 'AI_OVERLOADED');
  });
});

describe('InvoiceRecognitionService.recognize: error mapping', () => {
  // The route error depends on the kind of the GeminiError, as before; the code on the error is the in-band one.
  const cases: [GeminiErrorKind, ApiErrorCode, ApiErrorCode][] = [
    ['notConfigured', 'AI_NOT_CONFIGURED', 'AI_NOT_CONFIGURED'],
    ['keyRejected', 'AI_KEY_REJECTED', 'AI_KEY_REJECTED'],
    ['overloaded', 'AI_UNAVAILABLE', 'AI_OVERLOADED'],
    ['badResponse', 'AI_UNAVAILABLE', 'RECOGNITION_FAILED'],
    ['rejected', 'AI_REQUEST_REJECTED', 'RECOGNITION_FAILED'],
  ];

  it.each(cases)('kind %s (code %s) -> route error %s', async (kind, geminiCode, code) => {
    const { run, client } = setup();
    client.createInteraction.mockRejectedValue(new GeminiError(geminiCode, { kind }));

    await expectCoded(() => run(), code);
  });

  it('AC-20: text of Gemini that is not valid JSON -> RECOGNITION_FAILED', async () => {
    const { run, client } = setup();
    client.createInteraction.mockResolvedValue({
      steps: [{ type: 'model_output', content: [{ type: 'text', text: 'not json' }] }],
    });

    await expectCoded(() => run(), 'RECOGNITION_FAILED');
  });

  it('AC-20: zero lines after parsing -> NO_LINES_FOUND', async () => {
    const { run, repository } = setup({ lines: [] });

    await expectCoded(() => run(), 'NO_LINES_FOUND');
    expect(repository.matchLines).not.toHaveBeenCalled();
  });
});

describe('InvoiceRecognitionService: no writes', () => {
  it('AC-35: takes only the Gemini client and the read-only repository, no Prisma', () => {
    expect(InvoiceRecognitionService.length).toBe(2);
  });
});
