import { describe, it, expect } from 'vitest';
import { Prisma } from '../../generated/prisma/client.js';
import { buildRecognitionNote } from './recognition-note.js';

const D = (value: string) => new Prisma.Decimal(value);

describe('buildRecognitionNote', () => {
  it('AC-10: writes rate with a comma and delivery with a dot', () => {
    expect(buildRecognitionNote(D('41.50'), D('20.00'))).toBe(
      'Розпізнано: курс 41,50, доставка $20.00',
    );
  });

  it('AC-10: pads the rate to two decimals (41.5 -> 41,50)', () => {
    expect(buildRecognitionNote(D('41.5'), D('20'))).toBe('Розпізнано: курс 41,50, доставка $20.00');
  });

  it('AC-10: keeps all typed decimals (41.5375 -> 41,5375)', () => {
    expect(buildRecognitionNote(D('41.5375'), D('20'))).toBe(
      'Розпізнано: курс 41,5375, доставка $20.00',
    );
  });

  it('AC-10: integer rate gets two decimals', () => {
    expect(buildRecognitionNote(D('41'), D('20'))).toBe('Розпізнано: курс 41,00, доставка $20.00');
  });

  it('AC-10: no delivery is written as $0.00', () => {
    expect(buildRecognitionNote(D('41.50'), D('0'))).toBe('Розпізнано: курс 41,50, доставка $0.00');
  });

  it('AC-10: delivery with one decimal gets two', () => {
    expect(buildRecognitionNote(D('41.5'), D('12.5'))).toBe(
      'Розпізнано: курс 41,50, доставка $12.50',
    );
  });
});
