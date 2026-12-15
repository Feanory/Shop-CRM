import { test, expect } from '@playwright/test';
import { apiContext, loginPage } from './auth.js';
import { E2E_OWNER, WEB_URL } from './stand.js';

const BROWSER_DSN = 'https://crm@errors.invalid/1';
const CRASH_TEXT = 'Something went wrong';

const buildEnvelope = (dsn: string) => {
  const eventId = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
  const header = JSON.stringify({ event_id: eventId, dsn, sent_at: new Date().toISOString() });
  const itemHeader = JSON.stringify({ type: 'event' });
  const event = JSON.stringify({
    event_id: eventId,
    level: 'error',
    platform: 'javascript',
    exception: { values: [{ type: 'Error', value: 'e2e intake check' }] },
  });
  return `${header}\n${itemHeader}\n${event}\n`;
};

const envelopeHeaders = { 'Content-Type': 'text/plain;charset=UTF-8' };

test('envelope intake answers 204 for a valid envelope, 413 for a 201 KB body and 400 for another dsn', async ({
  playwright,
}) => {
  const request = await apiContext(playwright);

  const accepted = await request.post('/api/errors/envelope', {
    headers: envelopeHeaders,
    data: buildEnvelope(BROWSER_DSN),
  });
  expect(accepted.status()).toBe(204);

  const tooBig = await request.post('/api/errors/envelope', {
    headers: envelopeHeaders,
    data: 'x'.repeat(201 * 1024),
  });
  expect(tooBig.status()).toBe(413);

  const foreignDsn = await request.post('/api/errors/envelope', {
    headers: envelopeHeaders,
    data: buildEnvelope('https://other@example.com/5'),
  });
  expect(foreignDsn.status()).toBe(400);
  await request.dispose();
});

test('alerts webhook answers 404 for any secret when alerts are not configured', async ({ playwright }) => {
  // No X-Requested-With: the webhook skips CSRF, GlitchTip cannot send headers.
  const request = await playwright.request.newContext({ baseURL: WEB_URL });
  const response = await request.post(`/api/errors/alerts/${'s'.repeat(40)}`, {
    data: { text: 'e2e', attachments: [] },
  });
  expect(response.status()).toBe(404);
  await request.dispose();
});

test('after owner login the till shows and the crash screen is not visible', async ({ page }) => {
  await loginPage(page, E2E_OWNER.login, E2E_OWNER.password);
  await expect(page.getByRole('heading', { name: 'Till' })).toBeVisible();
  await expect(page.getByText(CRASH_TEXT)).toHaveCount(0);
});
