import { test, expect } from '@playwright/test';
import { WEB_URL } from './stand.js';

test('AC-1: API without a session is closed, /api/health stays public', async ({ playwright }) => {
  const anonymous = await playwright.request.newContext({
    baseURL: WEB_URL,
    extraHTTPHeaders: { 'X-Requested-With': 'crm' },
  });

  const products = await anonymous.get('/api/products');
  expect(products.status()).toBe(401);

  const health = await anonymous.get('/api/health');
  expect(health.status()).toBe(200);

  await anonymous.dispose();
});
