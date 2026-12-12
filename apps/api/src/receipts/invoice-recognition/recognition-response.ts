import { GeminiError } from '../../report-questions/gemini-errors.js';

export interface ParsedHeader {
  orderNumber: string | null;
  brand: string | null;
  subtotal: string | null;
  tax: string | null;
  orderDiscount: string | null;
}

export interface ParsedLine {
  image: unknown;
  itemNo: string | null;
  scent: string | null;
  type: string | null;
  typeUk: string | null;
  quantity: number | null;
  sum: string | null;
}

export interface ParsedRecognition {
  header: ParsedHeader;
  lines: ParsedLine[];
}

const MAX_LINES = 200;
const MAX_ITEM_NO = 40;
const MAX_NAME = 200;
const MAX_HEADER_TEXT = 100;
const MONEY = /^\d+(\.\d{1,2})?$/;

const rejected = () =>
  new GeminiError('Не вдалося розпізнати накладну, спробуйте ще раз', { kind: 'rejected' });

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const lastModelText = (steps: unknown[]): string => {
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i];
    if (!isRecord(step) || step.type !== 'model_output' || !Array.isArray(step.content)) {
      continue;
    }
    const parts: string[] = [];
    for (const part of step.content) {
      if (isRecord(part) && part.type === 'text' && typeof part.text === 'string') {
        parts.push(part.text);
      }
    }
    return parts.join('');
  }
  throw rejected();
};

const cleanText = (value: unknown, max: number): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed === '') {
    return null;
  }
  return trimmed.slice(0, max);
};

const cleanItemNo = (value: unknown): string | null => {
  const text = cleanText(value, Number.MAX_SAFE_INTEGER);
  if (text !== null && text.length > MAX_ITEM_NO) {
    return null;
  }
  return text;
};

const cleanQuantity = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 1) {
    return value;
  }
  return null;
};

const cleanMoney = (value: unknown): string | null => {
  if (typeof value !== 'string') {
    return null;
  }
  const stripped = value.replace(/USD/gi, '').replace(/[$,\s]/g, '');
  if (!MONEY.test(stripped)) {
    return null;
  }
  return stripped;
};

const parseHeader = (raw: Record<string, unknown>): ParsedHeader => ({
  orderNumber: cleanText(raw.orderNumber, MAX_HEADER_TEXT),
  brand: cleanText(raw.brand, MAX_HEADER_TEXT),
  subtotal: cleanMoney(raw.subtotal),
  tax: cleanMoney(raw.tax),
  orderDiscount: cleanMoney(raw.orderDiscount),
});

const parseLine = (raw: Record<string, unknown>): ParsedLine => ({
  image: raw.image,
  itemNo: cleanItemNo(raw.itemNo),
  scent: cleanText(raw.scent, MAX_NAME),
  type: cleanText(raw.type, MAX_NAME),
  typeUk: cleanText(raw.typeUk, MAX_NAME),
  quantity: cleanQuantity(raw.quantity),
  sum: cleanMoney(raw.sum),
});

export const parseRecognition = (steps: unknown[]): ParsedRecognition => {
  const text = lastModelText(steps);
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw rejected();
  }
  if (!isRecord(data) || !isRecord(data.header) || !Array.isArray(data.lines)) {
    throw rejected();
  }
  if (data.lines.length > MAX_LINES) {
    throw rejected();
  }
  const lines: ParsedLine[] = [];
  for (const rawLine of data.lines) {
    if (!isRecord(rawLine)) {
      throw rejected();
    }
    lines.push(parseLine(rawLine));
  }
  return { header: parseHeader(data.header), lines };
};
