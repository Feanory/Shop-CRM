import type { Product } from '@crm/shared';
import type { NewProduct } from '../types/product';
import { request } from './request';

export const getProducts = (search = ''): Promise<Product[]> =>
  request(`/products?q=${encodeURIComponent(search)}`);

export const getProductByBarcode = (barcode: string): Promise<Product> =>
  request(`/products/barcode/${encodeURIComponent(barcode)}`);

export const createProduct = (product: NewProduct): Promise<Product> =>
  request('/products', { method: 'POST', body: JSON.stringify(product) });
