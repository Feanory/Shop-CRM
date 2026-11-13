import type { ProductListQuery } from '@crm/shared';

/**
 * Query string for GET /api/products, e.g. "?q=rose&page=2".
 * Empty values and the "all" stock filter are left out to keep URLs short.
 */
export const toProductQueryString = (query: ProductListQuery): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '' || value === 'all') {
      continue;
    }
    params.set(key, String(value).trim());
  }
  const text = params.toString();
  if (!text) {
    return '';
  }
  return `?${text}`;
};
