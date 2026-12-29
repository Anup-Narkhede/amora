import { expect, signIn, signInToDashboard, test } from './helpers';

test('signs in with the correct PIN', async ({ page }) => {
  await signInToDashboard(page);
  await expect(page.getByText('Welcome, Dr. Vivek Tyagi')).toBeVisible();
});

test('rejects a wrong PIN', async ({ page }) => {
  await signIn(page, '9999');
  await expect(page.getByText('Wrong PIN for this person')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test('sends signed-out users to login', async ({ page }) => {
  await page.goto('/patients');
  await expect(page).toHaveURL(/\/login$/);
});

test('signing out closes the session', async ({ page }) => {
  await signInToDashboard(page);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});
