import { prisma } from '@/lib/server/db';
import { expect, test, choosePin, registerPatient, row, signInToDashboard } from './helpers';

test('a new hospital starts empty and never shows another hospital’s data', async ({ page, hospitalId }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await page.getByRole('button', { name: 'Switch hospital' }).click();
  await page.getByRole('menuitem', { name: 'Add hospital' }).click();
  await page.getByLabel('Hospital name').fill(`Apex ${hospitalId}`);
  await page.getByLabel('First PIN for the administrator').fill('483920');
  await page.getByRole('button', { name: 'Add and switch' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await expect(page.getByLabel('Staff member')).toContainText('Hospital Facility Admin');
  await expect(page.getByText('This hospital has no staff yet')).toBeVisible();
  await page.getByLabel('PIN').fill('483920');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await choosePin(page, '483920', '730184');
  await expect(page.getByText('No patients yet')).toBeVisible();
  await expect(row(page, 'Ramesh Patil')).toHaveCount(0);

  await page.goto('/billing');
  await expect(page.getByText('No invoices yet')).toBeVisible();
  await prisma.hospital.deleteMany({ where: { name: `Apex ${hospitalId}` } });
});
