import type { ParsedLine } from './recognition-response.js';

const normalize = (value: string | null): string => (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

const lineKey = (line: ParsedLine): string => {
  const quantity = String(line.quantity);
  const sum = String(line.sum);
  if (line.itemNo !== null && normalize(line.itemNo) !== '') {
    return ['item', normalize(line.itemNo), quantity, sum].join('|');
  }
  return ['name', normalize(line.scent), normalize(line.type), quantity, sum].join('|');
};

// The same line can appear on two overlapping screenshots. For each key we keep as many
// copies as the busiest single image shows, taking the first ones in the original order.
export const dedupeLines = (lines: ParsedLine[]): ParsedLine[] => {
  const countsByKey = new Map<string, Map<unknown, number>>();
  for (const line of lines) {
    const key = lineKey(line);
    let perImage = countsByKey.get(key);
    if (!perImage) {
      perImage = new Map<unknown, number>();
      countsByKey.set(key, perImage);
    }
    perImage.set(line.image, (perImage.get(line.image) ?? 0) + 1);
  }

  const allowed = new Map<string, number>();
  for (const [key, perImage] of countsByKey) {
    let max = 0;
    for (const count of perImage.values()) {
      if (count > max) {
        max = count;
      }
    }
    allowed.set(key, max);
  }

  const keptByKey = new Map<string, number>();
  const result: ParsedLine[] = [];
  for (const line of lines) {
    const key = lineKey(line);
    const kept = keptByKey.get(key) ?? 0;
    if (kept < (allowed.get(key) ?? 0)) {
      keptByKey.set(key, kept + 1);
      result.push(line);
    }
  }
  return result;
};
