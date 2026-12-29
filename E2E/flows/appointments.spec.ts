import type { Page } from '@playwright/test';
import { admit, discharge, expect, row, signInToDashboard, test } from './helpers';

/** Opens the booking form and fills the main fields. */
async function fill(page: Page, { patient, treatment, start, where, staff = 'Anand' }: { patient: string; treatment: string; start: string; where?: string; staff?: string }) {
  await page.getByRole('button', { name: 'Book appointment' }).click();
  const dialog = page.getByRole('dialog');
  const pick = async (label: string, text: string) => {
    const select = dialog.getByLabel(label);
    await select.selectOption((await select.locator('option', { hasText: text }).getAttribute('value'))!);
  };
  await pick('Patient', patient);
  await pick('Treatment', treatment);
  await dialog.getByLabel('Start time').fill(start);
  if (where) await pick('Where', where);
  await pick('With', staff);
  return dialog;
}

test('books at any time, warns about an overlap, and books anyway', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/appointments');
  let dialog = await fill(page, { patient: 'Ekta', treatment: 'Shirodhara', start: '14:10', where: 'Therapy Room 1' });
  await expect(dialog.getByText('Ends at 2:55 PM.')).toBeVisible(); // 45 minutes, from the price list
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  await expect(row(page, 'Ekta Tyagi')).toContainText('2:10 PM – 2:55 PM');
  await expect(row(page, 'Ekta Tyagi')).toContainText('Therapy Room 1');

  dialog = await fill(page, { patient: 'Santosh', treatment: 'Shirodhara', start: '14:30', where: 'Therapy Room 1', staff: 'Priya' });
  await expect(dialog.getByText('Therapy Room 1 is booked for Ekta Tyagi, 2:10 PM – 2:55 PM')).toBeVisible();
  // Moving it clears the warning, moving it back brings it again.
  await dialog.getByLabel('Start time').fill('14:55');
  await expect(dialog.getByText('This overlaps another booking')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Book appointment' })).toBeVisible();
  await dialog.getByLabel('Start time').fill('14:30');
  await dialog.getByRole('button', { name: 'Book anyway' }).click();
  await expect(row(page, 'Santosh Raskar')).toContainText('Overlap accepted by Dr. Vivek Tyagi');

  // An earlier one is listed first, here and on the dashboard.
  dialog = await fill(page, { patient: 'Walk-in', treatment: 'Naadi', start: '09:00' });
  await expect(dialog.getByLabel('Where').locator('option')).toHaveText(['No room needed']);
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  await expect(page.locator('tbody').getByRole('row').first()).toContainText('9:00 AM');
  await page.goto('/');
  await expect(page.getByRole('table', { name: 'Appointments today' }).locator('tbody').getByRole('row').first()).toContainText('Walk-in Patient');
});

test('an overlap made by someone else meanwhile is shown, and what was typed stays', async ({ page, context }) => {
  await signInToDashboard(page);
  await page.goto('/appointments');
  const dialog = await fill(page, { patient: 'Santosh', treatment: 'Shirodhara', start: '10:00', where: 'Therapy Room 1', staff: 'Priya' });
  await dialog.getByLabel('Notes').fill('Warm oil');

  const second = await context.newPage();
  await second.goto('/appointments');
  const theirs = await fill(second, { patient: 'Ekta', treatment: 'Shirodhara', start: '10:15', where: 'Therapy Room 1' });
  await theirs.getByRole('button', { name: 'Book appointment' }).click();
  await expect(row(second, 'Ekta Tyagi')).toBeVisible();
  await second.close();

  await dialog.getByRole('button', { name: /^Book/ }).click();
  await expect(dialog.getByText('Therapy Room 1 is booked for Ekta Tyagi')).toBeVisible();
  await expect(dialog.getByLabel('Notes')).toHaveValue('Warm oil');
  await dialog.getByRole('button', { name: 'Book anyway' }).click();
  await expect(row(page, 'Santosh Raskar')).toContainText('Warm oil');
});

test('edits, completes, cancels and reopens', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/appointments');
  let dialog = await fill(page, { patient: 'Ekta', treatment: 'Something else', start: '10:00' });
  await dialog.getByLabel('What for').fill('Follow-up');
  await dialog.getByLabel('Minutes').fill('20');
  await dialog.getByLabel('Where').selectOption('NONE');
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  await page.getByRole('button', { name: 'Edit Ekta Tyagi' }).click();
  dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Minutes')).toHaveValue('20');
  await expect(dialog.getByText('This overlaps another booking')).toHaveCount(0); // not with itself
  await dialog.getByLabel('Start time').fill('23:50');
  await expect(dialog.getByText('It must end before midnight.')).toBeVisible();
  await dialog.getByLabel('Start time').fill('16:00');
  await dialog.getByRole('button', { name: 'Save changes' }).click();
  await expect(row(page, 'Follow-up')).toContainText('4:00 PM – 4:20 PM');
  await page.getByRole('button', { name: 'Complete' }).click();
  await expect(row(page, 'Follow-up')).toContainText('Completed');
  await page.getByRole('button', { name: 'Reopen Ekta Tyagi' }).click();
  await expect(row(page, 'Follow-up')).toContainText('Scheduled');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();

  dialog = await fill(page, { patient: 'Ekta', treatment: 'Naadi', start: '16:10' });
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  await row(page, 'Follow-up').getByRole('button', { name: 'Reopen Ekta Tyagi' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Ekta Tyagi already has a booking, 4:10 PM – 4:30 PM');
  await page.getByRole('button', { name: 'Reopen anyway' }).click();
  await expect(row(page, 'Follow-up')).toContainText('Scheduled');
});

test('therapy in the patient’s own room, and what happens after discharge', async ({ page }) => {
  await signInToDashboard(page);
  // Tag it first: allowed in the therapy room or the patient's own room.
  await page.goto('/treatments');
  await page.getByLabel('Where Janu Basti can be given').selectOption("Patient's own room");
  await expect(page.getByText("Janu Basti: patient's own room.")).toBeVisible();
  await page.goto('/appointments');
  let dialog = await fill(page, { patient: 'Ekta', treatment: 'Janu Basti', start: '10:00' });
  await expect(dialog.getByText("they aren't admitted")).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await admit(page, 'Ekta Tyagi', '101');
  await page.goto('/appointments');
  dialog = await fill(page, { patient: 'Ekta', treatment: 'Janu Basti', start: '10:00' });
  await expect(dialog.getByLabel('Where').locator('option')).toHaveText(["Patient's own room (Room 101)"]);
  await dialog.getByRole('button', { name: 'Book appointment' }).click();
  await expect(row(page, 'Janu Basti')).toContainText('Room 101');
  await discharge(page, 'Ekta Tyagi');
  await page.goto('/appointments');
  await expect(row(page, 'Janu Basti')).toContainText('no longer admitted');
});

test('adds, edits and deletes a therapy room', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/rooms');
  await page.getByRole('button', { name: 'Add therapy room' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Steam Room');
  await dialog.getByLabel('Patients at once').fill('3');
  await dialog.getByRole('button', { name: 'Add therapy room' }).click();
  await expect(row(page, 'Steam Room')).toContainText('3');
  await page.getByRole('button', { name: 'Edit Steam Room' }).click();
  await dialog.getByLabel('Patients at once').fill('2');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(row(page, 'Steam Room')).toContainText('2');
  await page.getByRole('button', { name: 'Delete Steam Room' }).click();
  await page.getByRole('button', { name: 'Delete therapy room' }).click();
  await expect(row(page, 'Steam Room')).toHaveCount(0);
  await expect(page.getByText('0 beds').or(page.getByText(/of 3 beds in use/))).toBeVisible();
});
