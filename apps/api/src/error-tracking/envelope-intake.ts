import { scrubText } from './scrub.js';

export const BROWSER_DSN = 'https://crm@errors.invalid/1';

export type EnvelopeIntake = { valid: false } | { valid: true; body?: string };

type JsonObject = Record<string, unknown>;

const isPlainObject = (value: unknown): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const parseObject = (line: string | undefined): JsonObject | undefined => {
  if (line === undefined) {
    return undefined;
  }
  try {
    const value: unknown = JSON.parse(line);
    if (!isPlainObject(value)) {
      return undefined;
    }
    return value;
  } catch {
    return undefined;
  }
};

const scrubDeep = (value: unknown): unknown => {
  if (typeof value === 'string') {
    return scrubText(value);
  }
  if (Array.isArray(value)) {
    return value.map(scrubDeep);
  }
  if (value !== null && typeof value === 'object') {
    const result: JsonObject = {};
    for (const [key, inner] of Object.entries(value)) {
      result[key] = scrubDeep(inner);
    }
    return result;
  }
  return value;
};

const cleanUser = (user: unknown): JsonObject | undefined => {
  if (!isPlainObject(user)) {
    return undefined;
  }
  const source = user;
  const result: JsonObject = {};
  if (source.id !== undefined) {
    result.id = source.id;
  }
  if (source.role !== undefined) {
    result.role = source.role;
  }
  if (Object.keys(result).length === 0) {
    return undefined;
  }
  return result;
};

const cleanEvent = (event: JsonObject): JsonObject => {
  const copy: JsonObject = { ...event };
  delete copy.request;
  delete copy.breadcrumbs;
  delete copy.user;
  const scrubbed = scrubDeep(copy) as JsonObject;
  const user = cleanUser(event.user);
  if (user !== undefined) {
    scrubbed.user = scrubDeep(user);
  }
  return scrubbed;
};

// Checks the envelope text and keeps only cleaned event items, addressed to the real DSN.
// A valid envelope with no events has no body: there is nothing to forward.
export const intakeEnvelope = (text: string, internalDsn: string): EnvelopeIntake => {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  const header = parseObject(lines[0]);
  if (header === undefined || header.dsn !== BROWSER_DSN) {
    return { valid: false };
  }

  const outputLines: string[] = [];
  for (let index = 1; index < lines.length; index += 2) {
    const itemHeader = parseObject(lines[index]);
    if (itemHeader === undefined) {
      return { valid: false };
    }
    if (itemHeader.type !== 'event') {
      continue;
    }
    const payload = parseObject(lines[index + 1]);
    if (payload === undefined) {
      return { valid: false };
    }
    outputLines.push(JSON.stringify(itemHeader));
    outputLines.push(JSON.stringify(cleanEvent(payload)));
  }

  if (outputLines.length === 0) {
    return { valid: true };
  }
  const newHeader = JSON.stringify({ ...header, dsn: internalDsn });
  return { valid: true, body: [newHeader, ...outputLines].join('\n') + '\n' };
};
