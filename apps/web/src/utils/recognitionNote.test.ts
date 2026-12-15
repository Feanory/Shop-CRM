import { describe, expect, it } from 'vitest';
import { recognitionNote } from './recognitionNote';

describe('recognitionNote', () => {
  it('AC-24: English text with a dot in the rate', () => {
    expect(recognitionNote({ rate: '41.25', delivery: '12.00' }, 'en')).toBe('Recognised: rate 41.25, delivery $12.00');
  });

  it('AC-24: Ukrainian text with a comma in the rate and a dot in the delivery', () => {
    expect(recognitionNote({ rate: '41.25', delivery: '12.00' }, 'uk')).toBe('Розпізнано: курс 41,25, доставка $12.00');
  });

  it('AC-24: keeps all four decimals of the rate', () => {
    expect(recognitionNote({ rate: '41.1234', delivery: '0.00' }, 'en')).toBe(
      'Recognised: rate 41.1234, delivery $0.00',
    );
    expect(recognitionNote({ rate: '41.1234', delivery: '0.00' }, 'uk')).toBe(
      'Розпізнано: курс 41,1234, доставка $0.00',
    );
  });

  it('AC-24: a rate with trailing zero stays as the API sent it (41.20)', () => {
    expect(recognitionNote({ rate: '41.20', delivery: '5.50' }, 'uk')).toBe('Розпізнано: курс 41,20, доставка $5.50');
  });

  it('ignores other fields of the response', () => {
    const response = { rate: '41.25', delivery: '12.00', invoiceNumber: 'A-1', warnings: [] };
    expect(recognitionNote(response, 'en')).toBe('Recognised: rate 41.25, delivery $12.00');
  });
});
