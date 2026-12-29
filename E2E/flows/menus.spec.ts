import { addDays, todayLocal } from '@/lib/dates';
import { admit, discharge, expect, row, signInToDashboard, test } from './helpers';

test('adds a dish and assigns it straight to patients', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await admit(page, 'Santosh Raskar', '103');
  await page.getByRole('link', { name: 'Menus' }).click();
  await page.getByRole('button', { name: 'Add dish' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Vegetable soup');
  await dialog.getByLabel('Lunch').click();
  await dialog.getByLabel('Tags').fill('No salt');
  await dialog.getByLabel('Contains').fill('celery');
  await dialog.getByRole('button', { name: 'Add dish' }).click();
  await expect(row(page, 'Vegetable soup')).toContainText('Lunch');

  await page.getByRole('button', { name: 'Assign Vegetable soup' }).click();
  await expect(dialog.getByText('Contains celery')).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Assign', exact: true })).toBeDisabled();
  await dialog.getByLabel('Everyone').click();
  await dialog.getByLabel('Note for the kitchen').fill('Warm');
  await dialog.getByRole('button', { name: 'Assign to 2 patients' }).click();
  await expect(page.getByText('Vegetable soup sent to the kitchen for 2 patients.')).toBeVisible();

  // The same meal again for one of them asks first.
  await page.getByRole('button', { name: 'Assign Vegetable soup' }).click();
  await dialog.getByLabel('Ekta Tyagi').click();
  await dialog.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(dialog.getByText('Ekta Tyagi: Vegetable soup')).toBeVisible();
  await dialog.getByLabel('Date').fill(addDays(todayLocal(), 1));
  await dialog.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.getByText('Vegetable soup sent to the kitchen for Ekta Tyagi.')).toBeVisible();

  await page.goto('/kitchen');
  await expect(row(page, 'Santosh Raskar')).toContainText('No salt. Contains celery');
  await expect(row(page, 'Santosh Raskar')).toContainText('Note: Warm');
  await discharge(page, 'Ekta Tyagi');
  await page.goto('/kitchen');
  await page.getByRole('tab', { name: 'Tomorrow' }).click();
  await expect(row(page, 'Ekta Tyagi')).toContainText('Stopped: patient went home');
});

test('a dish switched off is not offered, and the Meals tab uses the menu', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await page.goto('/menus');
  await page.getByRole('button', { name: 'Switch Laja Manda off' }).click();
  await expect(row(page, 'Laja Manda')).toContainText('Off');
  await expect(page.getByRole('button', { name: 'Assign Laja Manda' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Rename Breakfast' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Morning meal');
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('table', { name: 'Meal times' })).toContainText('Morning meal');

  await page.goto('/ipd/UHID-2026-0001');
  await page.getByRole('tab', { name: /Meals/ }).click();
  await page.getByLabel('Meal', { exact: true }).selectOption('Morning meal');
  await expect(page.getByLabel('Dish').locator('option')).toHaveText(['Buttermilk (Takra)', 'Something else']);
  await page.getByLabel('Meal', { exact: true }).selectOption('Lunch (Madhyahna Bhojana)');
  await page.getByLabel('Dish').selectOption('Khichdi with ghee');
  await expect(page.getByText('Warm, mild. Contains milk')).toBeVisible();
  await page.getByRole('button', { name: 'Send to kitchen' }).click();
  await expect(row(page, 'Khichdi with ghee')).toContainText('Ordered for Kitchen');
});

test('a meal charged separately is on the bill, an included one is free', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await page.goto('/menus');
  await page.getByRole('button', { name: 'Add dish' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Special thali');
  await dialog.getByLabel('Charge').selectOption('Charged separately');
  await dialog.getByLabel('Price (₹)').fill('200');
  await dialog.getByLabel('GST').selectOption('5');
  await dialog.getByRole('button', { name: 'Add dish' }).click();
  await expect(row(page, 'Special thali')).toContainText('Charged: ₹200 + 5% GST');
  await expect(row(page, 'Mung Yusha')).toContainText('Included in stay');

  await page.getByRole('button', { name: 'Assign Special thali' }).click();
  await expect(dialog.getByText('Charged separately: ₹200 + 5% GST for each patient')).toBeVisible();
  await dialog.getByLabel('Ekta Tyagi').click();
  await dialog.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(page.getByText('sent to the kitchen for Ekta Tyagi')).toBeVisible();
  await page.getByRole('button', { name: 'Assign Mung Yusha' }).click();
  await dialog.getByLabel('Ekta Tyagi').click();
  await dialog.getByRole('button', { name: 'Assign', exact: true }).click();
  await expect(dialog).toHaveCount(0);

  await page.goto('/kitchen');
  await page.getByLabel(/Status of Breakfast.* for Ekta/).selectOption('Delivered');
  await expect(page.getByLabel(/Status of Breakfast.* for Ekta/)).toHaveValue('Delivered');
  await page.getByLabel(/Status of Evening.* for Ekta/).selectOption('Delivered');
  await expect(page.getByLabel(/Status of Evening.* for Ekta/)).toHaveValue('Delivered');
  await discharge(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'New invoice' }).click();
  await expect(dialog.getByRole('group', { name: 'Meals charged separately' }).getByLabel(/Special thali/)).toBeChecked();
  await expect(dialog.getByRole('group', { name: 'Meals included in the stay' }).getByLabel(/Mung Yusha/)).not.toBeChecked();
  await expect(dialog.getByLabel('Bill total')).toContainText('₹210');
  await dialog.getByRole('button', { name: 'Save invoice' }).click();
  await expect(row(page, 'Ekta Tyagi').first()).toContainText('₹210');
});
