export const AI_TOOL_NAMES = [
  'order_list',
  'products',
  'product_sales',
  'sales_summary',
  'sales_by_day',
  'sales_by_group',
  'dead_stock',
] as const;
export type AiToolName = (typeof AI_TOOL_NAMES)[number];

export const MIN_DAYS = 1;
export const MAX_ORDER_DAYS = 90;
export const MAX_DEAD_STOCK_DAYS = 3650;
export const DEFAULT_DEAD_STOCK_DAYS = 60;

const STOCK_VALUES = ['all', 'in', 'low', 'out'];
const GROUP_VALUES = ['brand', 'category'];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ParsedToolArgs = { ok: true; args: Record<string, unknown> } | { ok: false; error: string };

const fail = (error: string): ParsedToolArgs => ({ ok: false, error });

const isRealDate = (value: string): boolean => {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const isDays = (value: unknown, maxDays: number): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= MIN_DAYS && value <= maxDays;

const parseDays = (input: Record<string, unknown>, maxDays: number, fallback?: number): ParsedToolArgs => {
  const days = 'days' in input ? input.days : fallback;
  if (days === undefined) {
    return { ok: true, args: {} };
  }
  if (!isDays(days, maxDays)) {
    return fail(`days must be a whole number from ${MIN_DAYS} to ${maxDays}`);
  }
  return { ok: true, args: { days } };
};

const parseOptionalString = (input: Record<string, unknown>, key: string): string | undefined | null => {
  const value = input[key];
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== 'string') {
    return null;
  }
  return value;
};

const parsePeriod = (input: Record<string, unknown>): ParsedToolArgs => {
  const { from, to } = input;
  if (typeof from !== 'string' || typeof to !== 'string' || !isRealDate(from) || !isRealDate(to)) {
    return fail('from and to must be dates in the format YYYY-MM-DD');
  }
  if (from > to) {
    return fail('from must not be later than to');
  }
  return { ok: true, args: { from, to } };
};

const withQuery = (input: Record<string, unknown>, base: ParsedToolArgs): ParsedToolArgs => {
  if (!base.ok) {
    return base;
  }
  const query = parseOptionalString(input, 'query');
  if (query === null) {
    return fail('query must be a string');
  }
  if (query === undefined) {
    return base;
  }
  return { ok: true, args: { ...base.args, query } };
};

const parseOrderList = (input: Record<string, unknown>): ParsedToolArgs => {
  const days = parseDays(input, MAX_ORDER_DAYS);
  if (!days.ok) {
    return days;
  }
  const brand = parseOptionalString(input, 'brand');
  if (brand === null) {
    return fail('brand must be a string');
  }
  if (brand === undefined) {
    return days;
  }
  return { ok: true, args: { ...days.args, brand } };
};

const parseProducts = (input: Record<string, unknown>): ParsedToolArgs => {
  const stock = input.stock;
  if (stock === undefined) {
    return withQuery(input, { ok: true, args: {} });
  }
  if (typeof stock !== 'string' || !STOCK_VALUES.includes(stock)) {
    return fail(`stock must be one of: ${STOCK_VALUES.join(', ')}`);
  }
  return withQuery(input, { ok: true, args: { stock } });
};

const parseSalesByGroup = (input: Record<string, unknown>): ParsedToolArgs => {
  const period = parsePeriod(input);
  if (!period.ok) {
    return period;
  }
  const groupBy = input.groupBy;
  if (typeof groupBy !== 'string' || !GROUP_VALUES.includes(groupBy)) {
    return fail(`groupBy must be one of: ${GROUP_VALUES.join(', ')}`);
  }
  return { ok: true, args: { ...period.args, groupBy } };
};

/** Checks the arguments the model sent for a tool. Never throws. */
export const parseToolArgs = (name: string, args: unknown): ParsedToolArgs => {
  if (typeof args !== 'object' || args === null || Array.isArray(args)) {
    return fail('arguments must be an object');
  }
  const input = args as Record<string, unknown>;

  if (name === 'order_list') {
    return parseOrderList(input);
  }
  if (name === 'dead_stock') {
    return parseDays(input, MAX_DEAD_STOCK_DAYS, DEFAULT_DEAD_STOCK_DAYS);
  }
  if (name === 'products') {
    return parseProducts(input);
  }
  if (name === 'product_sales') {
    return withQuery(input, parsePeriod(input));
  }
  if (name === 'sales_summary' || name === 'sales_by_day') {
    return parsePeriod(input);
  }
  if (name === 'sales_by_group') {
    return parseSalesByGroup(input);
  }
  return fail(`unknown tool: ${name}`);
};
