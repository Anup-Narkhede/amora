import { expect, test as base, type Locator, type Page } from '@playwright/test';
import { prisma } from '@/lib/server/db';
import { createDemoHospital } from '@/lib/server/seed';

/** Gives every test its own hospital with demo data, so tests can run side by side. */
export const test = base.extend<{ hospitalId: string }>({
  hospitalId: [
    async ({ page }, use, info) => {
      const id = `test-${info.testId}-${Date.now()}`;
      await createDemoHospital(prisma, id);
      await page.addInitScript((hospitalId) => {
        if (!localStorage.getItem('hms_last_hospital')) localStorage.setItem('hms_last_hospital', hospitalId);
      }, id);
      await use(id);
      await prisma.hospital.delete({ where: { id } });
    },
    { auto: true },
  ],
});
export { expect };

export const DEMO_PIN = '1234';

/** A table row, or the card it becomes on phones. */
export function row(page: Page, text: string | RegExp): Locator {
  return page.locator('tbody').getByRole('row').filter({ hasText: text });
}

export async function signIn(page: Page, pin = DEMO_PIN, staffName = 'Vivek Tyagi') {
  await page.goto('/login');
  const staff = page.getByLabel('Staff member');
  const option = staff.locator('option', { hasText: staffName });
  await expect(option).toBeAttached();
  await staff.selectOption((await option.getAttribute('value'))!);
  await page.getByLabel('PIN').fill(pin);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signInToDashboard(page: Page) {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
}

/** The form shown when someone else chose your PIN. */
export async function choosePin(page: Page, current: string, next: string) {
  await expect(page.getByRole('heading', { name: 'Choose your own PIN' })).toBeVisible();
  await page.getByLabel('Current PIN').fill(current);
  await page.getByLabel(/^New PIN(?! again)/).fill(next);
  await page.getByLabel('New PIN again').fill(next);
  await page.getByRole('button', { name: 'Change PIN' }).click();
}

export async function registerPatient(page: Page, name: string, gender = 'MALE') {
  await page.goto('/patients');
  await page.getByRole('button', { name: 'Register patient' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Full name').fill(name);
  await dialog.getByLabel('Gender').selectOption(gender);
  await dialog.getByLabel('Phone').fill('9000000001');
  await dialog.getByRole('button', { name: 'Register patient' }).click();
  await expect(row(page, name)).toBeVisible();
}

export async function openChart(page: Page, name: string) {
  await page.goto('/patients');
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

export async function admit(page: Page, name: string, roomNumber: string) {
  await openChart(page, name);
  await page.getByRole('button', { name: 'Admit' }).click();
  const select = page.getByLabel('Room');
  const value = await select.locator('option', { hasText: `Room ${roomNumber} ` }).getAttribute('value');
  await select.selectOption(value!);
  await page.getByRole('button', { name: 'Admit patient' }).click();
  await expect(page.getByText(`${name} admitted to Room ${roomNumber}.`)).toBeVisible();
}

export async function openIpd(page: Page, name: string) {
  await openChart(page, name);
  await page.getByRole('link', { name: 'Inpatient chart' }).click();
  await expect(page.getByRole('tab', { name: /Vitals/ })).toBeVisible();
}

export async function addTherapy(page: Page, procedure: string) {
  await page.getByRole('tab', { name: /Therapies/ }).click();
  await page.getByLabel('Procedure').selectOption({ label: procedure });
  await page.getByRole('button', { name: 'Add therapy' }).click();
  await expect(page.getByText('Therapy added to the chart and the bill.')).toBeVisible();
}

export async function orderMeal(page: Page, instructions: string) {
  await page.getByRole('tab', { name: /Meals/ }).click();
  await page.getByLabel('Instructions').fill(instructions);
  await page.getByRole('button', { name: 'Send to kitchen' }).click();
  await expect(row(page, instructions)).toBeVisible();
}

export async function discharge(page: Page, name: string) {
  await openIpd(page, name);
  await page.getByRole('button', { name: 'Discharge', exact: true }).click();
  await page.getByRole('button', { name: 'Discharge patient' }).click();
  await expect(page).toHaveURL(/\/billing$/);
}
