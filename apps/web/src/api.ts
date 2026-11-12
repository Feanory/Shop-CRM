import type { CreateSaleRequest, Product, Sale } from '@crm/shared';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export interface Summary {
  revenue: string | number;
  receipts: number;
  topProducts: { productId: number; name?: string; quantity: number }[];
}

export const api = {
  products: (q = '') => request<Product[]>(`/products?q=${encodeURIComponent(q)}`),
  productByBarcode: (code: string) =>
    request<Product>(`/products/barcode/${encodeURIComponent(code)}`),
  createProduct: (data: Partial<Omit<Product, 'retailPrice'>> & { retailPrice: number }) =>
    request<Product>('/products', { method: 'POST', body: JSON.stringify(data) }),
  createSale: (data: CreateSaleRequest) =>
    request<Sale>('/sales', { method: 'POST', body: JSON.stringify(data) }),
  summary: () => request<Summary>('/reports/summary'),
  lowStock: () =>
    request<{ id: number; name: string; stock: number; minStock: number }[]>('/reports/low-stock'),
};

export const uah = (v: string | number) =>
  new Intl.NumberFormat('uk-UA', { style: 'currency', currency: 'UAH' }).format(Number(v));
