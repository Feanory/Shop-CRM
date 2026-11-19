import { beforeEach, describe, expect, it, vi } from 'vitest';
import { request } from './request';
import {
  createStocktake,
  deleteStocktake,
  getStocktake,
  getStocktakes,
  postStocktake,
  removeStocktakeLine,
  scanStocktake,
  setStocktakeCount,
} from './stocktakes';

vi.mock('./request', () => ({ request: vi.fn() }));

beforeEach(() => {
  vi.mocked(request).mockReset();
});

describe('stocktakes api', () => {
  it('getStocktakes sends status and page as a query string', () => {
    getStocktakes();
    getStocktakes({ status: 'IN_PROGRESS', page: 2 });

    expect(request).toHaveBeenCalledWith('/stocktakes');
    expect(request).toHaveBeenCalledWith('/stocktakes?status=IN_PROGRESS&page=2');
  });

  it('getStocktake and createStocktake', () => {
    const body = { scope: 'BRAND' as const, scopeValue: 'Lavanda', note: null };
    getStocktake(3);
    createStocktake(body);

    expect(request).toHaveBeenCalledWith('/stocktakes/3');
    expect(request).toHaveBeenCalledWith('/stocktakes', { method: 'POST', body: JSON.stringify(body) });
  });

  it('counts by scan or by an exact number', () => {
    scanStocktake(3, '482');
    setStocktakeCount(3, 7, 5);
    setStocktakeCount(3, 7, null);

    expect(request).toHaveBeenCalledWith('/stocktakes/3/scan', { method: 'POST', body: '{"barcode":"482"}' });
    expect(request).toHaveBeenCalledWith('/stocktakes/3/items/7', { method: 'PUT', body: '{"counted":5}' });
    expect(request).toHaveBeenCalledWith('/stocktakes/3/items/7', { method: 'PUT', body: '{"counted":null}' });
  });

  it('removes a line, deletes and posts', () => {
    removeStocktakeLine(3, 7);
    deleteStocktake(3);
    postStocktake(3, 'ZERO');

    expect(request).toHaveBeenCalledWith('/stocktakes/3/items/7', { method: 'DELETE' });
    expect(request).toHaveBeenCalledWith('/stocktakes/3', { method: 'DELETE' });
    expect(request).toHaveBeenCalledWith('/stocktakes/3/post', { method: 'POST', body: '{"uncounted":"ZERO"}' });
  });
});
