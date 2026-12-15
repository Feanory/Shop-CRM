import { test, expect } from '@playwright/test';
import { loginPage } from './auth.js';
import { E2E_OWNER } from './stand.js';

test('the app opens in English, switches to Ukrainian, keeps it after reload and switches back', async ({
  browser,
  page,
}) => {
  // The login page opens in English by default.
  await page.goto('/');
  await expect(page.getByLabel('Login', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  // Switch to Ukrainian and sign in with the Ukrainian labels.
  await page.getByText('УКР', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');
  await page.getByLabel('Логін').fill(E2E_OWNER.login);
  await page.getByLabel('Пароль', { exact: true }).fill(E2E_OWNER.password);
  await page.getByRole('button', { name: 'Увійти' }).click();
  await expect(page.getByRole('heading', { name: 'Каса' })).toBeVisible();

  // The choice survives a reload.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Каса' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'uk');

  // A fresh browser context has no stored choice: English again.
  const freshContext = await browser.newContext();
  const freshPage = await freshContext.newPage();
  await freshPage.goto('/');
  await expect(freshPage.getByLabel('Login', { exact: true })).toBeVisible();
  await expect(freshPage.locator('html')).toHaveAttribute('lang', 'en');
  await freshContext.close();
});

test('switching back to English after login shows the English heading', async ({ page }) => {
  await loginPage(page, E2E_OWNER.login, E2E_OWNER.password);
  await expect(page.getByRole('heading', { name: 'Till' })).toBeVisible();

  await page.getByText('УКР', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Каса' })).toBeVisible();

  await page.getByText('EN', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Till' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});
