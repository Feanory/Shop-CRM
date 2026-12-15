// The only place where stored system note texts live. The stored text stays Ukrainian;
// the web app recognises these notes and shows them in the current language.

import type { MovementType } from './index.js';

export const STOCK_CORRECTION_NOTE = 'Інвентаризація';
export const TORGSOFT_IMPORT_NOTE = 'Імпорт залишків з Торгсофт';

const STOCKTAKE_NOTE_PREFIX = 'Ревізія №';

export const WRITE_OFF_REASONS = {
  damaged: 'Брак / пошкодження',
  expired: 'Закінчився термін придатності',
  tester: 'Тестер',
  lost: 'Втрата / нестача',
  gift: 'Подарунок клієнту',
  other: 'Інше',
} as const;

export type WriteOffReason = keyof typeof WRITE_OFF_REASONS;

export type SystemNote =
  | { kind: 'stockCorrection' }
  | { kind: 'stocktake'; id: number }
  | { kind: 'torgsoftImport' }
  | { kind: 'writeOff'; reason: WriteOffReason; rest: string | null };

export const stocktakeNote = (id: number): string => `${STOCKTAKE_NOTE_PREFIX}${id}`;

export const writeOffNote = (reason: WriteOffReason, typed: string): string => {
  const text = WRITE_OFF_REASONS[reason];
  if (typed === '') {
    return text;
  }
  return `${text}: ${typed}`;
};

const REASON_KEYS = Object.keys(WRITE_OFF_REASONS) as WriteOffReason[];

export const parseSystemNote = (note: string | null, type: MovementType): SystemNote | null => {
  if (note === null) {
    return null;
  }
  if (note === STOCK_CORRECTION_NOTE) {
    return { kind: 'stockCorrection' };
  }
  if (note === TORGSOFT_IMPORT_NOTE) {
    return { kind: 'torgsoftImport' };
  }
  if (note.startsWith(STOCKTAKE_NOTE_PREFIX)) {
    const digits = note.slice(STOCKTAKE_NOTE_PREFIX.length);
    if (/^\d+$/.test(digits)) {
      return { kind: 'stocktake', id: Number(digits) };
    }
    return null;
  }
  if (type !== 'WRITE_OFF') {
    return null;
  }
  for (const reason of REASON_KEYS) {
    const text = WRITE_OFF_REASONS[reason];
    if (note === text) {
      return { kind: 'writeOff', reason, rest: null };
    }
    if (note.startsWith(`${text}: `)) {
      return { kind: 'writeOff', reason, rest: note.slice(text.length + 2) };
    }
  }
  return null;
};
