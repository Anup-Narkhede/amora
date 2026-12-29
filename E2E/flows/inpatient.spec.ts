import { expect, test, admit, discharge, openIpd, orderMeal, registerPatient, row, addTherapy, signInToDashboard,
} from './helpers';

test('B1: admitting a demo patient fills the bed and keeps every other patient', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await page.goto('/patients');
  await expect(row(page, 'Ekta Tyagi')).toContainText('In Room 101');
  await expect(row(page, 'Santosh Raskar')).toBeVisible();
  await page.goto('/rooms');
  await expect(row(page, 'Room 101')).toContainText('Full');
  await expect(row(page, 'Room 101')).toContainText('Ekta Tyagi');
});

test('B3: an inpatient therapy reaches the therapist, and discharge frees the bed', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await admit(page, 'Ramesh Patil', '101');
  await openIpd(page, 'Ramesh Patil');
  await addTherapy(page, 'Shirodhara (₹1,500)');

  await page.goto('/therapist');
  await expect(row(page, 'Ramesh Patil')).toContainText('Shirodhara');

  await discharge(page, 'Ramesh Patil');
  await page.goto('/rooms');
  await expect(row(page, 'Room 101')).toContainText('Available');
});

test('B3: a Panchakarma protocol appears day by day for the therapist', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/panchakarma');
  await page.getByRole('button', { name: 'Assign therapy' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Number of days').fill('3');
  await dialog.getByRole('button', { name: 'Assign therapy' }).click();
  await expect(page.getByText(/Abhyanga & Swedana assigned to .* for 3 days/)).toBeVisible();
  await page.goto('/therapist');
  await expect(row(page, 'Abhyanga & Swedana')).toContainText('1 of 3');
});

test('B7: a shared room stays available while it has a free bed', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await registerPatient(page, 'Suresh Kale');
  await page.goto('/rooms');
  await page.getByRole('button', { name: 'Add room' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Room number').fill('201');
  await dialog.getByLabel('Number of beds').fill('2');
  await dialog.getByRole('button', { name: 'Add room' }).click();
  await expect(row(page, 'Room 201')).toBeVisible();

  await admit(page, 'Ramesh Patil', '201');
  await admit(page, 'Suresh Kale', '201');
  await page.goto('/rooms');
  await expect(row(page, 'Room 201')).toContainText('Full');

  await discharge(page, 'Ramesh Patil');
  await page.goto('/rooms');
  await expect(row(page, 'Room 201')).toContainText('1 of 2');
  await expect(row(page, 'Room 201')).toContainText('Available');
});

test('B10, B12: the kitchen sees each meal and updates only the chosen one', async ({ page }) => {
  await signInToDashboard(page);
  await registerPatient(page, 'Ramesh Patil');
  await admit(page, 'Ramesh Patil', '101');
  await openIpd(page, 'Ramesh Patil');
  await orderMeal(page, 'Mung Yusha');
  await page.getByLabel('Instructions').fill('Laja Manda');
  await page.getByRole('button', { name: 'Send to kitchen' }).click();
  await expect(page.getByRole('alertdialog')).toContainText('Mung Yusha'); // the same meal twice
  await page.getByRole('button', { name: 'Order anyway' }).click();
  await expect(row(page, 'Laja Manda')).toBeVisible();

  await page.goto('/kitchen');
  await expect(row(page, 'Mung Yusha')).toContainText('Breakfast (Pratashahara)');
  await row(page, 'Mung Yusha').locator('select').selectOption('Delivered');
  await expect(row(page, 'Mung Yusha').locator('select')).toHaveValue('Delivered');
  await expect(row(page, 'Laja Manda').locator('select')).toHaveValue('Ordered for Kitchen');
});

test('vitals left blank are recorded as not measured, never guessed', async ({ page }) => {
  await signInToDashboard(page);
  await admit(page, 'Ekta Tyagi', '101');
  await openIpd(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'Save vitals' }).click();
  await expect(page.getByText('Enter at least one reading.')).toBeVisible();
  await page.getByLabel('Pulse (bpm)').fill('88');
  await page.getByRole('button', { name: 'Save vitals' }).click();
  await expect(row(page, '88 bpm')).toContainText('Not measured');
});

test('therapies come from the price list, with GST, or can be typed', async ({ page }) => {
  await signInToDashboard(page);
  await page.goto('/treatments');
  await page.getByRole('button', { name: 'Add treatment' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Nasya Special');
  await dialog.getByLabel('Price').fill('800');
  await dialog.getByLabel('GST').selectOption('5');
  await dialog.getByRole('button', { name: 'Add treatment' }).click();
  await expect(row(page, 'Nasya Special')).toBeVisible();

  await admit(page, 'Ekta Tyagi', '101');
  await openIpd(page, 'Ekta Tyagi');
  await addTherapy(page, 'Nasya Special (₹800 + 5% GST)');
  await page.getByLabel('Procedure').selectOption('Something else');
  await page.getByLabel('Name').fill('Vamana Karma');
  await page.getByLabel('Price (₹)').fill('2000');
  await page.getByRole('button', { name: 'Add therapy' }).click();
  await expect(row(page, 'Vamana Karma')).toContainText('₹2,000');

  await discharge(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'New invoice' }).click();
  await expect(dialog.getByLabel('Bill total')).toContainText('₹2,840'); // 800 + 40 GST + 2,000

  await page.goto('/panchakarma');
  await page.getByRole('button', { name: 'Assign therapy' }).click();
  const options = dialog.getByLabel('Therapy', { exact: true }).locator('option');
  await expect(options.filter({ hasText: 'Nasya Special' })).toHaveCount(1);
  await expect(options.filter({ hasText: 'Consultation' })).toHaveCount(0);
  await dialog.getByLabel('Therapy', { exact: true }).selectOption('Something else');
  await dialog.getByLabel('Therapy name').fill('Virechana Karma');
  await dialog.getByRole('button', { name: 'Assign therapy' }).click();
  await expect(row(page, 'Virechana Karma')).toBeVisible();
});
