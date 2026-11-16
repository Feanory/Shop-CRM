import type { Page, Product, ProductFilterOptions, ProductListQuery, StockMovement } from '@crm/shared';
import type { NewProduct } from '../types/product';
import { toProductQueryString } from '../utils/productQuery';
import { request } from './request';

const postJson = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const getProducts = (query: ProductListQuery = {}): Promise<Page<Product>> =>
  request(`/products${toProductQueryString(query)}`);

export const getProduct = (id: number): Promise<Product> => request(`/products/${id}`);

export const getProductFilterOptions = (): Promise<ProductFilterOptions> => request('/products/filter-options');

export const getProductByBarcode = (barcode: string): Promise<Product> =>
  request(`/products/barcode/${encodeURIComponent(barcode)}`);

export const createProduct = (product: NewProduct): Promise<Product> => request('/products', postJson(product));

export const updateProduct = (id: number, changes: Partial<NewProduct> & { isActive?: boolean }): Promise<Product> =>
  request(`/products/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });

export const getProductMovements = (id: number): Promise<StockMovement[]> => request(`/products/${id}/movements`);

/** Quick goods receipt for one product. The purchase price becomes the weighted average. */
export const receiveProduct = (productId: number, quantity: number, unitCost?: number, note?: string) =>
  request<{ received: number }>('/products/receipts', postJson({ note, items: [{ productId, quantity, unitCost }] }));

export const writeOffProduct = (id: number, quantity: number, reason: string): Promise<Product> =>
  request(`/products/${id}/write-off`, postJson({ quantity, reason }));

export const countProduct = (id: number, actualStock: number, note?: string): Promise<Product> =>
  request(`/products/${id}/inventory`, postJson({ actualStock, note }));
