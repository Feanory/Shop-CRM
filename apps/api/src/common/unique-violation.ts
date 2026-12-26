const asRecord = (value: unknown): Record<string, unknown> => {
  if (typeof value === 'object' && value !== null) {
    return value as Record<string, unknown>;
  }
  return {};
};

/**
 * Names of the unique fields/index behind a P2002; empty for any other error.
 * Prisma reports them as meta.target (array of fields); with the pg driver adapter (Prisma 7)
 * the index name is in meta.driverAdapterError.cause.constraint.index, e.g. "User_login_key".
 */
const uniqueTargets = (error: unknown): string[] => {
  if (asRecord(error).code !== 'P2002') {
    return [];
  }
  const meta = asRecord(asRecord(error).meta);
  const targets: string[] = [];
  if (Array.isArray(meta.target)) {
    targets.push(...meta.target.map(String));
  }
  const cause = asRecord(asRecord(meta.driverAdapterError).cause);
  const index = asRecord(cause.constraint).index;
  if (typeof index === 'string') {
    targets.push(index);
  }
  return targets;
};

/** True when the error says that this unique field already has the same value in another row. */
export const isUniqueViolation = (error: unknown, field: string): boolean =>
  uniqueTargets(error).some((target) => target.includes(field));
