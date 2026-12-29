import { expect, signInToDashboard, test } from './helpers';

test('the API page lists the routes and can try one', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await signInToDashboard(page);
  await page.goto('/api-docs');
  await expect(page.getByText('Hospital Management System API')).toBeVisible();
  await page.getByRole('heading', { name: 'Insurance claims' }).click();
  await expect(page.getByText('Record money received', { exact: true })).toBeVisible();
  await page.getByRole('heading', { name: 'Patients' }).click();
  const operation = page.locator('#operations-Patients-getPatients');
  await operation.click();
  await operation.getByRole('button', { name: 'Try it out' }).click();
  await operation.getByRole('button', { name: 'Execute' }).click();
  await expect(operation.locator('.live-responses-table')).toContainText('Ekta Tyagi');
  await expect(operation.locator('.live-responses-table tbody .response-col_status')).toContainText('200');
  expect(errors).toEqual([]);
});
