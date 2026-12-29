import { expect, test } from '@playwright/test';
import {
  admit, discharge, field, openIpd, orderMeal, registerPatient, row, scheduleTherapy, signInToDashboard,
} from './helpers';

test('B1: admitting a demo patient fills the bed and keeps every other patient', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await page.goto('/');
  await expect(row(page, 'Ekta Tyagi')).toContainText('IPD Hospitalized (Room 101');
  await expect(row(page, 'Santosh Raskar')).toBeVisible();
  await page.goto('/rooms');
  await expect(row(page, 'Room 101')).toContainText('OCCUPIED');
  await expect(row(page, 'Room 101')).toContainText('Ekta Tyagi');
});

test('B3: an inpatient therapy reaches the therapist, and discharge frees the bed', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await admit(page, 'Ramesh Patil', '101');
  await openIpd(page, 'Ramesh Patil');
  await scheduleTherapy(page, 'Shirodhara — ₹1500 (45 Mins)');

  await page.goto('/therapist');
  await expect(page.getByRole('heading', { name: 'Ramesh Patil' })).toBeVisible();
  await expect(page.getByText('Shirodhara').first()).toBeVisible();

  await discharge(page, 'Ramesh Patil');
  await page.goto('/rooms');
  await expect(row(page, 'Room 101')).toContainText('AVAILABLE');
});

test('B3: a Panchakarma protocol appears day by day for the therapist', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/panchakarma');
  await page.getByRole('button', { name: /Assign New Therapy Protocol/ }).click();
  await field(page, 'Therapist *').fill('Anand');
  await field(page, 'Total Days').fill('3');
  await page.getByRole('button', { name: 'Assign Therapy Protocol', exact: true }).click();
  await expect(page.getByText(/Assigned Abhyanga & Swedana \(3 days\)/)).toBeVisible();
  await page.goto('/therapist');
  await expect(page.getByText('Total Duration: 3 Days')).toBeVisible();
});

test('B7: a shared room stays available while it has a free bed', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await registerPatient(page, 'Suresh Kale');
  await page.goto('/rooms');
  await page.getByRole('button', { name: /Add Room \/ Bed/ }).click();
  await field(page, /Room \/ Bed (No|Number)/i).fill('201');
  await field(page, /Bed.*Capacity|Capacity/i).fill('2');
  await page.locator('form button[type=submit]').last().click();
  await expect(row(page, 'Room 201')).toBeVisible();

  await admit(page, 'Ramesh Patil', '201');
  await admit(page, 'Suresh Kale', '201');
  await page.goto('/rooms');
  await expect(row(page, 'Room 201')).toContainText('OCCUPIED');

  await discharge(page, 'Ramesh Patil');
  await page.goto('/rooms');
  await expect(row(page, 'Room 201')).toContainText('Suresh Kale (1/2 beds)');
  await expect(row(page, 'Room 201')).toContainText('AVAILABLE');
});

test('B10, B12: the kitchen sees each meal and updates only the chosen one', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await admit(page, 'Ramesh Patil', '101');
  await openIpd(page, 'Ramesh Patil');
  await orderMeal(page, 'Mung Yusha');
  await orderMeal(page, 'Laja Manda');

  await page.goto('/kitchen');
  await expect(row(page, 'Mung Yusha')).toContainText('Breakfast (Pratashahara)');
  await row(page, 'Mung Yusha').locator('select').selectOption('Delivered');
  await expect(row(page, 'Mung Yusha').locator('select')).toHaveValue('Delivered');
  await expect(row(page, 'Laja Manda').locator('select')).toHaveValue('Ordered for Kitchen');
});
