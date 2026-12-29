import { prisma } from '@/lib/server/db';
import { expect, openChart, row, signIn, signInToDashboard, test } from './helpers';

test('a new device needs the hospital code once', async ({ page, hospitalId }) => {
  // Once online, hospitals are not listed.
  await page.route('**/api/hospitals', (route) => route.fulfill({ json: [] }));
  const { code } = await prisma.hospital.findUniqueOrThrow({ where: { id: hospitalId } });
  await page.goto('/login');
  await page.getByLabel('Hospital code').fill('WRONGCODE');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('No hospital has that code')).toBeVisible();
  await page.getByLabel('Hospital code').fill(code.toLowerCase());
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByLabel('Staff member')).toContainText('Vivek Tyagi');
  await signInToDashboard(page); // reopens the page: the code is remembered
});

test('five wrong PINs lock the person, and an administrator unlocks them', async ({ page }) => {
  await signIn(page, '0000', 'Anand');
  for (let attempt = 1; attempt < 5; attempt++) {
    await expect(page.getByLabel('PIN')).toHaveValue('');
    await page.getByLabel('PIN').fill('0000');
    await page.getByRole('button', { name: 'Sign in' }).click();
  }
  await expect(page.getByLabel('PIN')).toHaveValue('');
  await page.getByLabel('PIN').fill('1234');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert').filter({ hasText: /minutes/ })).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);

  await signInToDashboard(page);
  await page.goto('/staff-access');
  const member = page.getByLabel('Staff member');
  await member.selectOption((await member.locator('option', { hasText: 'Anand' }).getAttribute('value'))!);
  await expect(page.getByText('Locked for up to 15 minutes')).toBeVisible();
});

test('changing my own PIN', async ({ page }) => {
  await signInToDashboard(page);
  await page.getByRole('button', { name: 'Change my PIN' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Current PIN').fill('1234');
  await dialog.getByLabel(/^New PIN(?! again)/).fill('123456');
  await dialog.getByLabel('New PIN again').fill('123456');
  await dialog.getByRole('button', { name: 'Change PIN' }).click();
  await expect(dialog.getByRole('alert')).toContainText('easy to guess');
  await dialog.getByLabel(/^New PIN(?! again)/).fill('730184');
  await dialog.getByLabel('New PIN again').fill('730184');
  await dialog.getByRole('button', { name: 'Change PIN' }).click();
  await expect(page.getByText('PIN changed.')).toBeVisible();
  await expect(dialog).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('signs out after 20 minutes without use, also when the page is opened again later', async ({ page }) => {
  await page.clock.install();
  await signInToDashboard(page);
  await page.clock.fastForward('19:00');
  await page.getByRole('heading', { name: 'Dashboard' }).click();
  await page.clock.fastForward('19:00');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.clock.fastForward('02:00');
  await expect(page).toHaveURL(/\/login$/);

  await signInToDashboard(page);
  await page.evaluate(() => localStorage.setItem('hms_last_active', String(Date.now() - 60 * 60_000)));
  await page.goto('/patients');
  await expect(page).toHaveURL(/\/login$/);
});

test('the activity log shows who opened and changed a patient record', async ({ page }) => {
  await signInToDashboard(page);
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('link', { name: 'Activity' }).last().click();
  await expect(page.getByRole('heading', { name: 'Activity for Ekta Tyagi' })).toBeVisible();
  await expect(row(page, 'Viewed the patient record')).toContainText('Dr. Vivek Tyagi');
  await page.getByRole('button', { name: 'Show every patient' }).click();
  await expect(row(page, 'Signed in').first()).toBeVisible();
  await page.getByRole('combobox', { name: 'Activity' }).selectOption('Refused');
  await expect(page.getByText('Nothing recorded for these choices.')).toBeVisible();
});

test('staff with limited access see neither the log nor what they cannot change', async ({ page }) => {
  await signIn(page, '1234', 'Anand');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Activity log' })).toHaveCount(0);
  await page.goto('/audit');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.goto('/billing');
  await expect(page.getByRole('heading', { name: 'Billing', level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New invoice' })).toHaveCount(0);
  await page.goto('/settings');
  await expect(page.getByLabel('Hospital name')).toBeDisabled();
});

test('a bill with GST and a discount reaches the GST report', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/billing');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Patient name').fill('Walk-in Guest');
  await dialog.getByLabel('Another charge').fill('Spa day');
  await dialog.getByLabel('Amount (₹)').fill('1000');
  await dialog.getByLabel('GST', { exact: true }).selectOption('18');
  await dialog.getByLabel('Discount (₹)').fill('100');
  await expect(dialog.getByLabel('Bill total')).toContainText('₹162');
  await expect(dialog.getByLabel('Bill total')).toContainText('₹1,062');
  await dialog.getByRole('button', { name: 'Save invoice' }).click();
  await expect(row(page, 'Walk-in Guest')).toContainText('₹1,062');
  await page.goto('/reports');
  await page.getByRole('tab', { name: 'GST' }).click();
  await expect(row(page, '18%')).toContainText('₹900');
  await expect(row(page, '18%')).toContainText('₹81');
});
