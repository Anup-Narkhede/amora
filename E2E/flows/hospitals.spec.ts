import { expect, test } from '@playwright/test';
import { DEMO_PIN, field, registerPatient, row, signInToDashboard } from './helpers';

test('a new hospital starts empty and never shows another hospital’s data', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await page.getByRole('button', { name: '+ New Tenant' }).click();
  await field(page, 'Hospital / Clinic Name').fill('Apex Hospital');
  await page.getByRole('button', { name: 'Create & Switch Tenant' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await expect(field(page, 'Select Doctor / Staff Profile')).toContainText('Hospital Facility Admin');
  await field(page, 'Security PIN').fill(DEMO_PIN);
  await page.getByRole('button', { name: /Authenticate & Open Portal/ }).click();
  await expect(page.getByText('No patients registered yet')).toBeVisible();
  await expect(row(page, 'Ramesh Patil')).toHaveCount(0);

  await page.goto('/billing');
  await expect(page.getByText('No invoices generated yet')).toBeVisible();
});
