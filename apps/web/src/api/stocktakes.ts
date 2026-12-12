import type {
  CreateStocktakeRequest,
  Page,
  Stocktake,
  StocktakeCountResult,
  StocktakeListQuery,
  StocktakeSummary,
  UncountedAction,
} from '@crm/shared';
import { request } from './request';

const toQueryString = (query: StocktakeListQuery): string => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  if (!text) {
    return '';
  }
  return `?${text}`;
};

export const getStocktakes = (query: StocktakeListQuery = {}): Promise<Page<StocktakeSummary>> =>
  request(`/stocktakes${toQueryString(query)}`);

export const getStocktake = (id: number): Promise<Stocktake> => request(`/stocktakes/${id}`);

/** Starts a stocktake. Stock does not change until it is posted. */
export const createStocktake = (body: CreateStocktakeRequest): Promise<Stocktake> =>
  request('/stocktakes', { method: 'POST', body: JSON.stringify(body) });

/** One scanned unit: +1 to the product's line. */
export const scanStocktake = (id: number, barcode: string): Promise<StocktakeCountResult> =>
  request(`/stocktakes/${id}/scan`, { method: 'POST', body: JSON.stringify({ barcode }) });

/** Sets the exact counted amount; null marks the line as not counted. */
export const setStocktakeCount = (
  id: number,
  productId: number,
  counted: number | null,
): Promise<StocktakeCountResult> =>
  request(`/stocktakes/${id}/items/${productId}`, { method: 'PUT', body: JSON.stringify({ counted }) });

export const removeStocktakeLine = (id: number, productId: number): Promise<{ deleted: boolean }> =>
  request(`/stocktakes/${id}/items/${productId}`, { method: 'DELETE' });

export const deleteStocktake = (id: number): Promise<{ deleted: boolean }> =>
  request(`/stocktakes/${id}`, { method: 'DELETE' });

/** Posts a stocktake: sets the stock to the counted amounts. Cannot be undone. */
export const postStocktake = (id: number, uncounted: UncountedAction): Promise<Stocktake> =>
  request(`/stocktakes/${id}/post`, { method: 'POST', body: JSON.stringify({ uncounted }) });
