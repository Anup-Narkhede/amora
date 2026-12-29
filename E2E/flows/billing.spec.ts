import { expect, test } from '@playwright/test';
import {
  admit, discharge, field, openIpd, registerPatient, row, scheduleTherapy, signInToDashboard,
} from './helpers';

test('B2, B4, B11: a discharge bill settles once and reaches Reports', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await admit(page, 'Ramesh Patil', '101');
  await openIpd(page, 'Ramesh Patil');
  await scheduleTherapy(page, 'Shirodhara — ₹1500 (45 Mins)');
  await discharge(page, 'Ramesh Patil');

  await expect(page.getByText('1 Pending Discharge Bill')).toBeVisible();
  await page.getByRole('button', { name: '+ Generate Invoice' }).click();
  await expect(field(page, 'Patient Full Name')).toHaveValue('Ramesh Patil');
  await expect(field(page, 'Total Amount')).toHaveValue('1500');
  await page.getByRole('button', { name: 'Save Invoice' }).click();
  await expect(page.getByText(/discharge settlement updated/)).toBeVisible();
  await expect(row(page, 'Ramesh Patil')).toContainText(/INV-\d{4}-003/);

  // Settled: no longer pending, and the therapy isn't offered a second time.
  await expect(page.getByText(/Pending Discharge Bill/)).toHaveCount(0);
  await page.getByRole('button', { name: '+ Generate Invoice' }).click();
  await expect(field(page, 'Patient Full Name')).toHaveValue('');
  const patients = field(page, 'Select Registered / Discharged Patient');
  const value = await patients.locator('option', { hasText: 'Ramesh Patil' }).getAttribute('value');
  await patients.selectOption(value!);
  await expect(field(page, 'Patient Full Name')).toHaveValue('Ramesh Patil');
  await expect(page.getByText('IPD Scheduled')).toHaveCount(0);

  await page.goto('/reports');
  await expect(page.getByText('Showing 3 recorded invoices')).toBeVisible();
  await expect(page.getByText('₹4,300')).toBeVisible(); // 300 + 2,500 demo + 1,500
});
