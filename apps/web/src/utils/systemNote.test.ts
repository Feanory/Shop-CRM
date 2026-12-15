import { describe, expect, it } from 'vitest';
import { systemNoteText } from './systemNote';

describe('systemNoteText', () => {
  it('translates the stock correction note', () => {
    expect(systemNoteText('Інвентаризація', 'ADJUSTMENT', 'en')).toBe('Stock correction');
  });

  it('translates the stocktake note with its number', () => {
    expect(systemNoteText('Ревізія №5', 'ADJUSTMENT', 'en')).toBe('Stocktake #5');
  });

  it('translates the Torgsoft import note', () => {
    expect(systemNoteText('Імпорт залишків з Торгсофт', 'RECEIPT', 'en')).toBe('Torgsoft stock import');
  });

  it.each([
    ['Брак / пошкодження', 'Damaged'],
    ['Закінчився термін придатності', 'Expired'],
    ['Тестер', 'Tester'],
    ['Втрата / нестача', 'Lost / shortage'],
    ['Подарунок клієнту', 'Gift to a customer'],
    ['Інше', 'Other'],
  ])('translates the write-off reason "%s" to "%s"', (stored, english) => {
    expect(systemNoteText(stored, 'WRITE_OFF', 'en')).toBe(english);
  });

  it('keeps what the person typed after the reason literally', () => {
    expect(systemNoteText('Тестер: for the window', 'WRITE_OFF', 'en')).toBe('Tester: for the window');
    expect(systemNoteText('Інше: {{x}}', 'WRITE_OFF', 'en')).toBe('Other: {{x}}');
    expect(systemNoteText('Брак / пошкодження: $t(a) & <b>', 'WRITE_OFF', 'en')).toBe('Damaged: $t(a) & <b>');
  });

  it('Ukrainian returns exactly the stored text', () => {
    expect(systemNoteText('Інвентаризація', 'ADJUSTMENT', 'uk')).toBe('Інвентаризація');
    expect(systemNoteText('Ревізія №5', 'ADJUSTMENT', 'uk')).toBe('Ревізія №5');
    expect(systemNoteText('Імпорт залишків з Торгсофт', 'RECEIPT', 'uk')).toBe('Імпорт залишків з Торгсофт');
    expect(systemNoteText('Тестер: вітрина', 'WRITE_OFF', 'uk')).toBe('Тестер: вітрина');
    expect(systemNoteText('Тестер', 'WRITE_OFF', 'uk')).toBe('Тестер');
  });

  it('keeps an unknown note as stored', () => {
    expect(systemNoteText('Накладна 12 від Аромат', 'RECEIPT', 'en')).toBe('Накладна 12 від Аромат');
    expect(systemNoteText('Тестер', 'SALE', 'en')).toBe('Тестер');
  });

  it('gives an empty text for no note', () => {
    expect(systemNoteText(null, 'RECEIPT', 'en')).toBe('');
    expect(systemNoteText(null, 'WRITE_OFF', 'uk')).toBe('');
  });
});
