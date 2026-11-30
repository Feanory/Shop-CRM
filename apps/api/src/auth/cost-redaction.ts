export const COST_KEYS = [
  'purchasePrice',
  'unitCost',
  'cost',
  'profit',
  'costValue',
  'shortageCost',
  'surplusCost',
];

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
};

export const redactCost = (value: unknown): unknown => {
  if (Array.isArray(value)) {
    return value.map((item) => redactCost(item));
  }
  if (!isPlainObject(value)) {
    return value;
  }
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(value)) {
    if (!COST_KEYS.includes(key)) {
      result[key] = redactCost(value[key]);
    }
  }
  return result;
};
