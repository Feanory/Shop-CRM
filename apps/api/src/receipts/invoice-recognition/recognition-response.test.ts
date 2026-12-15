import { describe, it, expect } from 'vitest';
import { GeminiError } from '../../report-questions/gemini-errors.js';
import { parseRecognition } from './recognition-response.js';

const MESSAGE = 'Could not recognise the invoice, please try again';

const stepsWith = (text: string) => [{ type: 'thought' }, { type: 'model_output', content: [{ type: 'text', text }] }];

const reply = (header: Record<string, unknown>, lines: Record<string, unknown>[]) =>
  stepsWith(JSON.stringify({ header, lines }));

const lineWith = (patch: Record<string, unknown>) => ({
  image: 1,
  itemNo: '028004921',
  scent: 'Mahogany Teakwood',
  type: 'PocketBac Hand Sanitizer',
  typeUk: 'Антисептик',
  quantity: 3,
  sum: '12.50',
  ...patch,
});

const parseLine = (patch: Record<string, unknown>) => parseRecognition(reply({}, [lineWith(patch)])).lines[0];
const parseHeader = (patch: Record<string, unknown>) => parseRecognition(reply(patch, [])).header;

const expectRejected = (steps: unknown[]) => {
  let error: unknown;
  try {
    parseRecognition(steps as any);
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(GeminiError);
  expect((error as GeminiError).kind).toBe('rejected');
  expect((error as GeminiError).code).toBe('RECOGNITION_FAILED');
  expect((error as GeminiError).message).toBe(MESSAGE);
};

describe('parseRecognition: valid reply', () => {
  it('returns header and lines from the text of the model_output step', () => {
    const result = parseRecognition(
      reply({ orderNumber: 'SO-1', brand: 'Bath', subtotal: '88.35', tax: null, orderDiscount: null }, [lineWith({})]),
    );

    expect(result).toEqual({
      header: { orderNumber: 'SO-1', brand: 'Bath', subtotal: '88.35', tax: null, orderDiscount: null },
      lines: [lineWith({})],
    });
  });

  it('reads the last model_output step', () => {
    const steps = [
      { type: 'model_output', content: [{ type: 'text', text: 'not json' }] },
      ...reply({ orderNumber: 'LAST' }, []),
    ];

    expect(parseRecognition(steps).header.orderNumber).toBe('LAST');
  });

  it('fills missing header fields with null', () => {
    expect(parseHeader({})).toEqual({ orderNumber: null, brand: null, subtotal: null, tax: null, orderDiscount: null });
  });
});

describe('parseRecognition: white list (AC-33)', () => {
  it('AC-33: drops shipTo, billTo and address from header and lines', () => {
    const steps = stepsWith(
      JSON.stringify({
        header: { orderNumber: 'X', shipTo: 'John Doe', billTo: 'Jane', address: '1 Main St' },
        lines: [{ ...lineWith({}), address: '1 Main St', shipTo: 'John' }],
        shipTo: 'John Doe',
      }),
    );

    const result = parseRecognition(steps);

    expect(Object.keys(result).sort()).toEqual(['header', 'lines']);
    expect(Object.keys(result.header).sort()).toEqual(['brand', 'orderDiscount', 'orderNumber', 'subtotal', 'tax']);
    expect(Object.keys(result.lines[0]).sort()).toEqual([
      'image',
      'itemNo',
      'quantity',
      'scent',
      'sum',
      'type',
      'typeUk',
    ]);
    expect(JSON.stringify(result)).not.toMatch(/John|Jane|Main St/);
  });
});

describe('parseRecognition: normalization', () => {
  it.each([
    [3, 3],
    [1, 1],
    [0, null],
    [-2, null],
    [1.5, null],
    ['3', null],
    [null, null],
  ])('AC-13: quantity %j -> %j', (input, expected) => {
    expect(parseLine({ quantity: input }).quantity).toBe(expected);
  });

  it.each([
    ['$1,234.50', '1234.50'],
    ['USD 12.5', '12.5'],
    ['12.50 USD', '12.50'],
    [' $ 1 234.5 ', '1234.5'],
    ['88', '88'],
    ['0.00', '0.00'],
    ['12.345', null],
    ['abc', null],
    ['-5.00', null],
    ['', null],
    [null, null],
    ['12.', null],
  ])('AC-13: money %j -> %j', (input, expected) => {
    expect(parseLine({ sum: input }).sum).toBe(expected);
    expect(parseHeader({ subtotal: input }).subtotal).toBe(expected);
    expect(parseHeader({ tax: input }).tax).toBe(expected);
    expect(parseHeader({ orderDiscount: input }).orderDiscount).toBe(expected);
  });

  it('trims strings and turns empty ones into null', () => {
    const line = parseLine({ itemNo: '  028004921 ', scent: '   ', type: '', typeUk: ' Антисептик ' });
    expect(line.itemNo).toBe('028004921');
    expect(line.scent).toBeNull();
    expect(line.type).toBeNull();
    expect(line.typeUk).toBe('Антисептик');
    expect(parseHeader({ orderNumber: '  ', brand: ' Bath ' })).toMatchObject({ orderNumber: null, brand: 'Bath' });
  });

  it('itemNo longer than 40 characters becomes null, 40 stays', () => {
    expect(parseLine({ itemNo: 'a'.repeat(41) }).itemNo).toBeNull();
    expect(parseLine({ itemNo: 'a'.repeat(40) }).itemNo).toBe('a'.repeat(40));
  });

  it('caps scent, type and typeUk at 200 characters', () => {
    const line = parseLine({ scent: 's'.repeat(250), type: 't'.repeat(250), typeUk: 'u'.repeat(250) });
    expect(line.scent).toBe('s'.repeat(200));
    expect(line.type).toBe('t'.repeat(200));
    expect(line.typeUk).toBe('u'.repeat(200));
  });

  it('caps orderNumber and brand at 100 characters', () => {
    const header = parseHeader({ orderNumber: 'n'.repeat(150), brand: 'b'.repeat(150) });
    expect(header.orderNumber).toBe('n'.repeat(100));
    expect(header.brand).toBe('b'.repeat(100));
  });
});

describe('parseRecognition: rejected replies', () => {
  it('rejects more than 200 lines', () => {
    expectRejected(
      reply(
        {},
        Array.from({ length: 201 }, () => lineWith({})),
      ),
    );
  });

  it('accepts exactly 200 lines', () => {
    expect(
      parseRecognition(
        reply(
          {},
          Array.from({ length: 200 }, () => lineWith({})),
        ),
      ).lines,
    ).toHaveLength(200);
  });

  it('rejects text that is not JSON', () => {
    expectRejected(stepsWith('Sorry, I cannot read this'));
  });

  it('rejects when there is no model_output step', () => {
    expectRejected([{ type: 'thought' }]);
  });

  it.each([
    ['an array', '[]'],
    ['a string', '"text"'],
    ['null', 'null'],
    ['no lines', JSON.stringify({ header: {} })],
    ['lines not an array', JSON.stringify({ header: {}, lines: 'x' })],
    ['a line that is not an object', JSON.stringify({ header: {}, lines: [5] })],
    ['header not an object', JSON.stringify({ header: 'x', lines: [] })],
  ])('rejects the wrong shape: %s', (_name, text) => {
    expectRejected(stepsWith(text));
  });

  it('does not put the model text into the error message', () => {
    try {
      parseRecognition(stepsWith('John Doe, 1 Main St'));
    } catch (e) {
      expect((e as Error).message).not.toContain('John');
    }
  });
});
