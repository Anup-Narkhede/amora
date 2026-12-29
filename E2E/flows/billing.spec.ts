import { addTherapy, admit, discharge, expect, openIpd, registerPatient, row, signInToDashboard, test } from './helpers';

test('B2, B4, B11: a discharge bill settles once and reaches Reports', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await admit(page, 'Ramesh Patil', '101');
  await openIpd(page, 'Ramesh Patil');
  await addTherapy(page, 'Shirodhara — ₹1500 (45 Mins)');
  await discharge(page, 'Ramesh Patil');

  const due = page.locator('dl', { hasText: 'Discharge bills due' });
  await expect(due).toContainText('1');
  await page.getByRole('button', { name: 'New invoice' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByLabel('Patient').locator('option:checked')).toHaveText(/Bill due: Ramesh Patil/);
  await expect(dialog.getByLabel('Bill total')).toContainText('₹1,500');
  await dialog.getByRole('button', { name: 'Save invoice' }).dblclick(); // must still make one invoice
  await expect(page.getByText(/saved and the discharge bill settled/)).toBeVisible();
  await expect(row(page, 'Ramesh Patil')).toContainText(/INV-\d{4}-003/);

  // Settled: no longer due, and the therapy isn't offered a second time.
  await expect(due).toContainText('0');
  await page.getByRole('button', { name: 'New invoice' }).click();
  await expect(dialog.getByLabel('Patient').locator('option:checked')).toHaveText('Not registered');
  const patients = dialog.getByLabel('Patient').first();
  await patients.selectOption((await patients.locator('option', { hasText: 'Ramesh Patil' }).getAttribute('value'))!);
  await expect(dialog.getByRole('button', { name: /summary for the family/ })).toBeVisible();
  await expect(dialog.getByText('From this stay')).toHaveCount(0);

  await page.goto('/reports');
  await expect(page.locator('dl', { hasText: 'Income 2026–27' })).toContainText('₹4,300');
  await page.getByRole('tab', { name: 'Invoices by date' }).click();
  await expect(page.getByText('₹4,300')).toBeVisible(); // 300 + 2,500 demo + 1,500
  await page.getByLabel('From', { exact: true }).fill('2026-10-29');
  await page.getByLabel('To', { exact: true }).fill('2026-10-29');
  await expect(page.locator('dl', { hasText: 'Billed in this period' })).toContainText('₹2,500');
});

test('printing an invoice shows only the document', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/billing');
  await page.evaluate(() => { window.print = () => document.body.setAttribute('data-printed', 'yes'); });
  await row(page, 'Ekta Tyagi').getByRole('button', { name: 'Print' }).click();
  await expect(page.locator('body')).toHaveAttribute('data-printed', 'yes');
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('[data-print-area]');
  await expect(sheet).toContainText('Amora Panchkarma & Wellness Center');
  await expect(sheet).toContainText('INV-2026-002');
  await expect(sheet).toContainText('₹2,500');
  await expect(page.getByRole('navigation')).toBeHidden();
});

test('an invoice opened right after a discharge still picks that patient once the list refreshes', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await openIpd(page, 'Ekta Tyagi');
  await addTherapy(page, 'Shirodhara — ₹1500 (45 Mins)');
  // A slow connection: the patient list arrives after the form is open.
  await page.route('**/api/patients', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await route.continue();
  });
  await discharge(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'New invoice' }).click();
  await expect(page.getByRole('dialog').getByLabel('Bill total')).toContainText('₹1,500');
});
