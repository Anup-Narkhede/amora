import { choosePin, expect, openChart, row, signIn, signInToDashboard, test } from './helpers';

test('books and completes an appointment', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/appointments');
  await page.getByRole('button', { name: 'Book appointment' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Book appointment' }).click();
  await expect(page.getByText('Appointment booked for Santosh Raskar.')).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('table', { name: 'Appointments today' })).toContainText('Santosh Raskar');
  await page.goto('/appointments');
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(row(page, 'Santosh Raskar')).toContainText('Completed');
});

test('issues a prescription', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/prescriptions');
  await page.getByRole('button', { name: 'New prescription' }).click();
  await page.getByLabel('Diagnosis').fill('Amavata');
  await page.getByRole('textbox', { name: 'Medicine' }).fill('Triphala');
  await page.getByRole('button', { name: 'Issue prescription' }).click();
  await expect(page.getByText('Prescription issued for Santosh Raskar.')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Amavata')).toContainText('Triphala');
});

test('adds and adjusts stock', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/inventory');
  await page.getByRole('button', { name: 'Add medicine' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Narayan Oil');
  await dialog.getByLabel('Quantity').fill('5');
  await dialog.getByLabel('Price per unit').fill('150.50');
  await dialog.getByRole('button', { name: 'Add medicine' }).click();
  await expect(row(page, 'Narayan Oil')).toContainText('₹150.50');
  await page.getByRole('button', { name: 'Add 10 Narayan Oil' }).click();
  await expect(row(page, 'Narayan Oil')).toContainText('15 Liters');
});

test('keeps a form open and explains the problem', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/rooms');
  await page.getByRole('button', { name: 'Add room' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Room number').fill('101');
  await dialog.getByRole('button', { name: 'Add room' }).click();
  await expect(dialog.getByRole('alert')).toContainText('already exists');
  await dialog.getByLabel('Room number').fill('301');
  await dialog.getByRole('button', { name: 'Add room' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(row(page, 'Room 301')).toBeVisible();
});

test('adds and deletes a treatment', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/treatments');
  await page.getByRole('button', { name: 'Add treatment' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Udvartana');
  await dialog.getByLabel('Price').fill('650');
  await dialog.getByRole('button', { name: 'Add treatment' }).click();
  await expect(row(page, 'Udvartana')).toContainText('₹650');
  await page.getByRole('button', { name: 'Delete Udvartana' }).click();
  await page.getByRole('button', { name: 'Delete treatment' }).click();
  await expect(row(page, 'Udvartana')).toHaveCount(0);
});

test('saved hospital settings show in the menu', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/settings');
  await page.getByLabel('Hospital name').fill('Amora Test Clinic');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('button', { name: /Amora Test Clinic/ })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Hospital name')).toHaveValue('Amora Test Clinic');
});

test('saves a consultation', async ({ page }) => {
  await signInToDashboard(page);
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'New consultation' }).click();
  await page.getByLabel('BP (mmHg)').fill('118/76');
  await page.getByLabel('Complaints').fill('Back pain');
  await page.getByLabel('Diagnosis').fill('Katishoola');
  await page.getByRole('textbox', { name: 'Medicine' }).fill('Triphala');
  await page.getByRole('button', { name: 'Save consultation' }).click();
  await expect(page.getByRole('heading', { name: 'Katishoola' })).toBeVisible();
  await page.reload();
  const note = page.getByRole('article');
  await expect(note).toContainText('118/76 mmHg');
  await expect(note).toContainText('Triphala');
  await expect(note).not.toContainText('Pulse'); // it wasn't measured
});

test('a new staff member signs in with a changed PIN and only sees what they may', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/staff');
  await page.getByRole('button', { name: 'Add staff' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full name').fill('Sunita Rao');
  await dialog.getByLabel('Role').selectOption('Therapist');
  await dialog.getByLabel('Qualification').fill('Certified');
  await dialog.getByLabel('First PIN').fill('483920');
  await dialog.getByRole('button', { name: 'Add staff' }).click();
  await expect(row(page, 'Sunita Rao')).toBeVisible();

  await page.goto('/staff-access');
  const member = page.getByLabel('Staff member');
  await member.selectOption((await member.locator('option', { hasText: 'Sunita Rao' }).getAttribute('value'))!);
  await page.getByRole('checkbox', { name: 'View kitchen' }).click();
  await page.getByRole('button', { name: 'Save permissions' }).click();
  await expect(page.getByText('Permissions saved for Sunita Rao.')).toBeVisible();
  await page.getByLabel('New PIN').fill('594038');
  await page.getByRole('button', { name: 'Change PIN' }).click();
  await expect(page.getByText('PIN changed for Sunita Rao.')).toBeVisible();

  await signIn(page, '594038', 'Sunita Rao');
  await choosePin(page, '594038', '730184');
  await expect(page.getByText('Welcome, Sunita Rao')).toBeVisible();
  const menu = page.getByRole('navigation', { name: 'Main' });
  await expect(menu.getByRole('link', { name: 'Rooms' })).toBeVisible();
  await expect(menu.getByRole('link', { name: 'Kitchen' })).toHaveCount(0);
  await expect(menu.getByRole('link', { name: 'Reports' })).toHaveCount(0);
  await page.goto('/reports');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await page.goto('/rooms');
  await expect(row(page, 'Room 101')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add room' })).toHaveCount(0);
});
