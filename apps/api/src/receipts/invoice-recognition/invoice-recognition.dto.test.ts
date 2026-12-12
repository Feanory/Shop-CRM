import 'reflect-metadata';
import { describe, expect, it } from 'vitest';
import { plainToInstance } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import { RecognizeInvoiceDto } from './invoice-recognition.dto.js';

const RATE_MESSAGE = 'Курс має бути числом від 0,0001 до 1000, не більше 4 знаків після коми';
const DELIVERY_MESSAGE = 'Доставка має бути числом від 0, не більше 2 знаків після коми';
const FILES_MESSAGE = 'Можна до 10 зображень або один PDF, разом до 10 МБ';
const MAX_BYTES = 10_485_760;

const png = { mimeType: 'image/png', data: 'AAAA' };
const pdf = { mimeType: 'application/pdf', data: 'AAAA' };

const collect = (errors: ValidationError[]): string[] => {
  const messages: string[] = [];
  for (const error of errors) {
    messages.push(...Object.values(error.constraints ?? {}));
    messages.push(...collect(error.children ?? []));
  }
  return messages;
};

const check = async (overrides: Record<string, unknown>) => {
  const body = { supplierId: 3, rate: '41,50', delivery: '20.00', files: [png], ...overrides };
  const dto = plainToInstance(RecognizeInvoiceDto, body);
  return { dto, messages: collect(await validate(dto, { whitelist: true })) };
};

const withoutKey = async (key: string) => {
  const body: Record<string, unknown> = { supplierId: 3, rate: '41,50', files: [png] };
  delete body[key];
  const dto = plainToInstance(RecognizeInvoiceDto, body);
  return { dto, messages: collect(await validate(dto, { whitelist: true })) };
};

const fileOfBytes = (bytes: number, mimeType = 'image/png') => ({
  mimeType,
  data: Buffer.alloc(bytes, 1).toString('base64'),
});

describe('RecognizeInvoiceDto', () => {
  it('accepts a valid request', async () => {
    expect((await check({})).messages).toEqual([]);
  });

  describe('supplierId', () => {
    it.each([['3'], [1.5], [null]])('rejects %j', async (value) => {
      expect((await check({ supplierId: value })).messages.length).toBeGreaterThan(0);
    });

    it('rejects a missing supplierId', async () => {
      expect((await withoutKey('supplierId')).messages.length).toBeGreaterThan(0);
    });
  });

  describe('rate', () => {
    it.each(['41,50', '41.5', '0,0001', '1000', '1000,0000', '1', '0.5', '999'])(
      'AC-4: accepts %s',
      async (rate) => {
        expect((await check({ rate })).messages).toEqual([]);
      },
    );

    it.each([
      ['0'],
      ['0,0000'],
      ['1000,0001'],
      ['1000.5'],
      ['1001'],
      ['12345'],
      ['41,12345'],
      ['abc'],
      ['-5'],
      [''],
      ['41,'],
      [' 41'],
      ['4 1'],
    ])('AC-4: rejects "%s" with the rate message', async (rate) => {
      expect((await check({ rate })).messages).toContain(RATE_MESSAGE);
    });

    it('AC-4: rejects a number instead of a string', async () => {
      expect((await check({ rate: 41.5 })).messages).toContain(RATE_MESSAGE);
    });

    it('AC-4: rejects a missing rate with the rate message', async () => {
      expect((await withoutKey('rate')).messages).toContain(RATE_MESSAGE);
    });
  });

  describe('delivery', () => {
    it('AC-4: defaults to "0" when omitted', async () => {
      const { dto, messages } = await withoutKey('delivery');
      expect(messages).toEqual([]);
      expect(dto.delivery).toBe('0');
    });

    it.each(['0', '20', '20.00', '20,5', '999999', '999999,99', '0,01'])('AC-4: accepts %s', async (delivery) => {
      expect((await check({ delivery })).messages).toEqual([]);
    });

    it.each([['-1'], ['1,234'], ['1234567'], ['abc'], [''], ['20,'], ['1 000']])(
      'AC-4: rejects "%s" with the delivery message',
      async (delivery) => {
        expect((await check({ delivery })).messages).toContain(DELIVERY_MESSAGE);
      },
    );
  });

  describe('files', () => {
    it.each(['image/jpeg', 'image/png', 'image/webp', 'image/heic'])('AC-5: accepts %s', async (mimeType) => {
      expect((await check({ files: [{ mimeType, data: 'AAAA' }] })).messages).toEqual([]);
    });

    it('AC-5: accepts one PDF alone', async () => {
      expect((await check({ files: [pdf] })).messages).toEqual([]);
    });

    it('AC-5: accepts 10 images', async () => {
      expect((await check({ files: Array.from({ length: 10 }, () => png) })).messages).toEqual([]);
    });

    it('AC-5: rejects 11 images', async () => {
      expect((await check({ files: Array.from({ length: 11 }, () => png) })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: rejects an empty files list', async () => {
      expect((await check({ files: [] })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: rejects missing files', async () => {
      expect((await withoutKey('files')).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: rejects an unsupported mime type', async () => {
      expect((await check({ files: [{ mimeType: 'image/gif', data: 'AAAA' }] })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: rejects two PDFs', async () => {
      expect((await check({ files: [pdf, pdf] })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: rejects a PDF together with an image', async () => {
      expect((await check({ files: [png, pdf] })).messages).toContain(FILES_MESSAGE);
    });

    it.each([['not base64!!'], ['']])('AC-5: rejects data "%s" that is not base64', async (data) => {
      expect((await check({ files: [{ mimeType: 'image/png', data }] })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: rejects a file without data', async () => {
      expect((await check({ files: [{ mimeType: 'image/png' }] })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: accepts exactly 10 485 760 decoded bytes', async () => {
      expect((await check({ files: [fileOfBytes(MAX_BYTES)] })).messages).toEqual([]);
    });

    it('AC-5: rejects 10 485 761 decoded bytes', async () => {
      expect((await check({ files: [fileOfBytes(MAX_BYTES + 1)] })).messages).toContain(FILES_MESSAGE);
    });

    it('AC-5: sums decoded bytes over all files', async () => {
      const half = MAX_BYTES / 2;
      expect((await check({ files: [fileOfBytes(half), fileOfBytes(half)] })).messages).toEqual([]);
      expect((await check({ files: [fileOfBytes(half), fileOfBytes(half + 1)] })).messages).toContain(FILES_MESSAGE);
    });
  });
});
