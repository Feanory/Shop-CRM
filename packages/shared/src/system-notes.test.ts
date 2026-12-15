import { describe, it, expect } from 'vitest';
import type { MovementType } from './index.js';
import {
  STOCK_CORRECTION_NOTE,
  TORGSOFT_IMPORT_NOTE,
  WRITE_OFF_REASONS,
  parseSystemNote,
  stocktakeNote,
  writeOffNote,
} from './system-notes.js';

const ALL_TYPES: MovementType[] = ['RECEIPT', 'SALE', 'WRITE_OFF', 'ADJUSTMENT', 'RETURN'];

describe('system note texts', () => {
  it('keeps the stored texts byte for byte', () => {
    expect(STOCK_CORRECTION_NOTE).toBe('Інвентаризація');
    expect(TORGSOFT_IMPORT_NOTE).toBe('Імпорт залишків з Торгсофт');
    expect(stocktakeNote(5)).toBe('Ревізія №5');
    expect(WRITE_OFF_REASONS).toEqual({
      damaged: 'Брак / пошкодження',
      expired: 'Закінчився термін придатності',
      tester: 'Тестер',
      lost: 'Втрата / нестача',
      gift: 'Подарунок клієнту',
      other: 'Інше',
    });
  });
});

describe('writeOffNote', () => {
  it('AC-23: stores the reason text alone when nothing is typed', () => {
    expect(writeOffNote('tester', '')).toBe('Тестер');
  });

  it('AC-23: stores the reason text, ": " and the typed part as typed', () => {
    expect(writeOffNote('tester', 'for the shop window')).toBe('Тестер: for the shop window');
  });

  it('stores every reason with its Ukrainian text', () => {
    expect(writeOffNote('damaged', 'x')).toBe('Брак / пошкодження: x');
    expect(writeOffNote('other', 'x')).toBe('Інше: x');
  });
});

describe('parseSystemNote', () => {
  it('AC-22: recognises "Інвентаризація" for any movement type', () => {
    for (const type of ALL_TYPES) {
      expect(parseSystemNote('Інвентаризація', type)).toEqual({ kind: 'stockCorrection' });
    }
  });

  it('AC-22: recognises "Ревізія №5" as a stocktake with its id, for any movement type', () => {
    for (const type of ALL_TYPES) {
      expect(parseSystemNote('Ревізія №5', type)).toEqual({ kind: 'stocktake', id: 5 });
    }
  });

  it('AC-22: recognises the Torgsoft import note for any movement type', () => {
    for (const type of ALL_TYPES) {
      expect(parseSystemNote('Імпорт залишків з Торгсофт', type)).toEqual({ kind: 'torgsoftImport' });
    }
  });

  it('AC-22: a WRITE_OFF note equal to a reason has no rest', () => {
    expect(parseSystemNote('Тестер', 'WRITE_OFF')).toEqual({ kind: 'writeOff', reason: 'tester', rest: null });
    expect(parseSystemNote('Брак / пошкодження', 'WRITE_OFF')).toEqual({
      kind: 'writeOff',
      reason: 'damaged',
      rest: null,
    });
  });

  it('AC-22: a WRITE_OFF note "<reason>: <text>" keeps the rest as typed', () => {
    expect(parseSystemNote('Тестер: для вітрини', 'WRITE_OFF')).toEqual({
      kind: 'writeOff',
      reason: 'tester',
      rest: 'для вітрини',
    });
  });

  it('AC-22: a WRITE_OFF note starting with a reason but without ": " is shown as typed', () => {
    expect(parseSystemNote('Тестерний набір', 'WRITE_OFF')).toBeNull();
  });

  it('AC-22: a receipt note "Інше: акція" is not translated', () => {
    expect(parseSystemNote('Інше: акція', 'RECEIPT')).toBeNull();
  });

  it('AC-22: a reason text alone is not translated for a non-write-off movement', () => {
    expect(parseSystemNote('Тестер', 'ADJUSTMENT')).toBeNull();
  });

  it('AC-22: any other note is shown as typed', () => {
    expect(parseSystemNote('розбитий флакон', 'WRITE_OFF')).toBeNull();
  });

  it('AC-22: a null note gives null', () => {
    expect(parseSystemNote(null, 'WRITE_OFF')).toBeNull();
  });

  it('a stocktake note with a non-numeric id is not a system note', () => {
    expect(parseSystemNote('Ревізія №abc', 'ADJUSTMENT')).toBeNull();
    expect(parseSystemNote('Ревізія №', 'ADJUSTMENT')).toBeNull();
  });

  it('round-trips what writeOffNote builds', () => {
    expect(parseSystemNote(writeOffNote('gift', 'для клієнта'), 'WRITE_OFF')).toEqual({
      kind: 'writeOff',
      reason: 'gift',
      rest: 'для клієнта',
    });
    expect(parseSystemNote(writeOffNote('lost', ''), 'WRITE_OFF')).toEqual({
      kind: 'writeOff',
      reason: 'lost',
      rest: null,
    });
  });
});
