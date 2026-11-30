import type { APIRequestContext, BrowserContext, PlaywrightWorkerArgs } from '@playwright/test';
import { E2E_OWNER, WEB_URL } from './stand.js';

/** API client logged in as the e2e owner; sends the CSRF header the API requires on every request. */
export const apiContext = async (playwright: PlaywrightWorkerArgs['playwright']): Promise<APIRequestContext> => {
  const api = await playwright.request.newContext({
    baseURL: WEB_URL,
    extraHTTPHeaders: { 'X-Requested-With': 'crm' },
  });
  const response = await api.post('/api/auth/login', { data: E2E_OWNER });
  if (!response.ok()) {
    throw new Error(`E2E owner login failed: HTTP ${response.status()}`);
  }
  return api;
};

/** Copies the API session cookie into the browser context so pages open already logged in. */
export const loginBrowser = async (context: BrowserContext, api: APIRequestContext) => {
  const { cookies } = await api.storageState();
  await context.addCookies(cookies);
};
