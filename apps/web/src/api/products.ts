import type { Product } from '@crm/shared';
import type { NewProduct } from '../types/product';
import { request } from './request';

export function getProducts(search = ''): Promise<Product[]> {
  return request(`/products?q=${encodeURIComponent(search)}`);
}

export function getProductByBarcode(barcode: string): Promise<Product> {
  return request(`/products/barcode/${encodeURIComponent(barcode)}`);
}

export function createProduct(product: NewProduct): Promise<Product> {
  return request('/products', { method: 'POST', body: JSON.stringify(product) });
}
