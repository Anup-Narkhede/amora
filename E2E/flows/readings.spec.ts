import { expect, openChart, row, signInToDashboard, test } from './helpers';

test('a new patient: readings first, then the consultation has them already', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/patients');
  await page.getByRole('button', { name: 'Register patient' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full name').fill('Akash Rane');
  await dialog.getByLabel('Phone').fill('9000000001');
  await dialog.getByLabel('BP (mmHg)').fill('118/76');
  await dialog.getByLabel('Weight (kg)').fill('70.5');
  await dialog.getByRole('button', { name: 'Register patient' }).click();
  await openChart(page, 'Akash Rane');
  await expect(row(page, '118/76 mmHg')).toContainText('70.5 kg');

  await page.getByRole('button', { name: 'New consultation' }).click();
  await expect(dialog.getByText("Filled in from today's readings")).toBeVisible();
  await expect(dialog.getByLabel('BP (mmHg)')).toHaveValue('118/76');
  await expect(dialog.getByLabel('Weight (kg)')).toHaveValue('70.5');
  await expect(dialog.getByLabel('Pulse (bpm)')).toHaveValue(''); // not measured, so not filled in
  await dialog.getByLabel('Complaints').fill('Back pain');
  await dialog.getByLabel('Diagnosis').fill('Katishoola');
  await dialog.getByRole('button', { name: 'Save consultation' }).click();
  await expect(page.getByRole('article').filter({ hasText: 'Katishoola' })).toContainText('70.5 kg');
});

test('an existing patient: readings on the record, then again on admission', async ({ page }) => {
  await signInToDashboard(page);
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'Record readings' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: 'Save readings' }).click();
  await expect(dialog.getByRole('alert')).toContainText('at least one');
  await dialog.getByLabel('BP (mmHg)').fill('140/90');
  await dialog.getByRole('button', { name: 'Save readings' }).click();
  await expect(row(page, '140/90 mmHg')).toBeVisible();

  await page.getByRole('button', { name: 'Admit' }).click();
  await expect(dialog.getByText('Already taken today: BP 140/90')).toBeVisible();
  await dialog.getByLabel('Pulse (bpm)').fill('92');
  await dialog.getByRole('button', { name: 'Admit patient' }).click();
  await expect(page.getByText(/admitted to Room/)).toBeVisible();
  await page.getByRole('link', { name: 'Inpatient chart' }).click();
  await expect(row(page, '92 bpm')).toBeVisible();
  await expect(row(page, '140/90 mmHg')).toBeVisible();
});
