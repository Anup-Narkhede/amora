import { expect, test } from '@playwright/test';
import { signIn, signInToDashboard } from './helpers';

test('signs in with the correct PIN', async ({ page }) => {
  await signInToDashboard(page);
  await expect(page.getByText('Dr. Vivek Tyagi').first()).toBeVisible();
});

test('rejects a wrong PIN', async ({ page }) => {
  await signIn(page, '9999');
  await expect(page.getByText('Invalid security PIN')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('sends signed-out users to login', async ({ page }) => {
  await page.goto('/patients');
  await expect(page).toHaveURL(/\/login$/);
});

test('locking the session signs the user out', async ({ page }) => {
  await signInToDashboard(page);
  await page.getByRole('button', { name: /Lock \/ Switch/ }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});
