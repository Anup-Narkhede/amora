import { expect, test } from '@playwright/test';
import { registerPatient, row, signInToDashboard } from './helpers';

test('a registered patient is still there after a reload', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await page.reload();
  await expect(row(page, 'Ramesh Patil')).toBeVisible();
  await page.goto('/patients');
  await expect(row(page, 'Ramesh Patil')).toBeVisible();
  await expect(row(page, 'Ekta Tyagi')).toBeVisible();
});

test('B6: searching from the top bar filters the directory', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await page.getByPlaceholder(/Quick Search/).fill('ramesh');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/search=ramesh/);
  await expect(row(page, 'Ekta Tyagi')).toHaveCount(0);
  await expect(row(page, 'Ramesh Patil')).toBeVisible();
});

test('B8: patients get consecutive UHIDs', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'First Patient');
  await registerPatient(page, 'Second Patient');
  await expect(row(page, 'First Patient')).toContainText(/UHID-\d{4}-0003/);
  await expect(row(page, 'Second Patient')).toContainText(/UHID-\d{4}-0004/);
});
