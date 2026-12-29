import { expect, test } from '@playwright/test';
import { field, openChart, openIpd, admit, row, signInToDashboard } from './helpers';

test('books and completes an appointment', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/appointments');
  await page.getByRole('button', { name: '+ Book Appointment' }).click();
  await page.getByRole('button', { name: 'Confirm Appointment' }).click();
  await expect(page.getByText(/Appointment booked for Santosh Raskar/)).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: /Mark Completed/ }).click();
  await expect(page.getByRole('button', { name: /Mark Completed/ })).toHaveCount(0);
});

test('issues a prescription', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/prescriptions');
  await page.getByRole('button', { name: /Create New Rx/ }).click();
  await field(page, 'Diagnosis / Clinical Notes').fill('Amavata');
  await page.getByPlaceholder('e.g. Yograj Guggulu').fill('Triphala');
  await page.getByRole('button', { name: 'Issue Prescription' }).click();
  await expect(page.getByText('Prescription issued for Santosh Raskar.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Amavata').first()).toBeVisible();
});

test('adds and adjusts stock', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/inventory');
  await page.getByRole('button', { name: /Add New Formulation/ }).click();
  await field(page, 'Medicine Name').fill('Narayan Oil');
  await field(page, 'Stock Qty').fill('5');
  await page.getByRole('button', { name: 'Save Formulation' }).click();
  await row(page, 'Narayan Oil').getByRole('button', { name: '+10' }).click();
  await expect(row(page, 'Narayan Oil')).toContainText('15');
  await page.reload();
  await expect(row(page, 'Narayan Oil')).toContainText('15');
});

test('adds and deletes a treatment', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/treatments');
  await field(page, 'Treatment / Service Name').fill('Udvartana');
  await field(page, 'Standard Price').fill('650');
  await page.getByRole('button', { name: 'Save to Rate Master' }).click();
  await expect(row(page, 'Udvartana')).toContainText('650');
  await row(page, 'Udvartana').getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Confirm Delete' }).click();
  await expect(row(page, 'Udvartana')).toHaveCount(0);
});

test('saved hospital settings show in the top bar', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/settings');
  await expect(field(page, 'Contact Phone Number')).not.toHaveValue('');
  await field(page, 'Hospital / Clinic Name').fill('Amora Test Clinic');
  await page.getByRole('button', { name: 'Save Hospital Settings' }).click();
  await expect(page.locator('nav').getByRole('heading', { name: 'Amora Test Clinic' })).toBeVisible();
  await page.reload();
  await expect(field(page, 'Hospital / Clinic Name')).toHaveValue('Amora Test Clinic');
});

test('saves a consultation and an inpatient round', async ({ page }) => {
  await signInToDashboard(page);
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: /Start OPD Consultation/ }).click();
  await page.getByPlaceholder('Type symptoms...').fill('Back pain');
  await page.getByPlaceholder('e.g. Katishoola / Gridhrasi').fill('Katishoola');
  await page.getByPlaceholder('Medicine Name').fill('Triphala');
  await page.locator('form button[type=submit]').click();
  await expect(page.getByText('Katishoola').first()).toBeVisible();
  await page.reload();
  await expect(page.getByText('Katishoola').first()).toBeVisible();

  await admit(page, 'Ekta Tyagi', '101');
  await openIpd(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: /^Save V/ }).click();
  await expect(row(page, '98.6 °F')).toBeVisible();
  await page.getByRole('button', { name: /Doctor SOAP Notes/ }).click();
  await field(page, 'SOAP Notes *').fill('Improving');
  await page.getByRole('button', { name: /^Save Rou/ }).click();
  await expect(row(page, 'Improving')).toBeVisible();
});

test('a new staff member signs in with a changed PIN and only sees what they may', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/staff');
  await field(page, 'Full Name').fill('Sunita Rao');
  await field(page, 'Role Classification').selectOption({ label: 'Therapist' });
  await field(page, 'Credentials / Registration No.').fill('Certified');
  await page.getByRole('button', { name: '+ Register Staff Member' }).click();
  await expect(page.getByText('Sunita Rao added to the staff roster.')).toBeVisible();

  await page.goto('/staff-access');
  await page.getByRole('button', { name: /Sunita Rao/ }).first().click();
  await page.getByPlaceholder('Enter 4-6 digit PIN...').fill('4321');
  await page.getByRole('button', { name: 'Update PIN' }).click();
  await expect(page.getByText('Login PIN updated for Sunita Rao')).toBeVisible();
  // New staff start without access to Reports; saving stores that.
  await page.getByRole('button', { name: /Implement Changes for Sunita Rao/ }).click();
  await expect(page.getByText('Security matrix saved for Sunita Rao')).toBeVisible();

  await page.goto('/login');
  const staff = field(page, 'Select Doctor / Staff Profile');
  await expect(staff).toContainText('Sunita Rao');
  const value = await staff.locator('option', { hasText: 'Sunita Rao' }).getAttribute('value');
  await staff.selectOption(value!);
  await field(page, 'Security PIN').fill('4321');
  await page.getByRole('button', { name: /Authenticate/ }).click();
  await expect(page.getByText('Sunita Rao (Therapist)')).toBeVisible();
  await page.goto('/reports');
  await expect(page.getByRole('heading', { name: 'Clinical Operations Command Center' })).toBeVisible();
  await page.goto('/rooms');
  await expect(page.getByText('View Only').first()).toBeVisible();
});
