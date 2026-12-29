import { expect, type Locator, type Page } from '@playwright/test';

export const DEMO_PIN = '1234';

/** The form control that sits next to a visible label. */
export function field(scope: Page | Locator, label: string | RegExp): Locator {
  return scope.locator('label', { hasText: label }).locator('xpath=..').locator('input, select, textarea').first();
}

export function row(page: Page, text: string | RegExp): Locator {
  return page.locator('tbody tr', { hasText: text });
}

export async function signIn(page: Page, pin = DEMO_PIN) {
  await page.goto('/login');
  await expect(field(page, 'Select Doctor / Staff Profile')).toContainText('Vivek Tyagi');
  await field(page, 'Security PIN').fill(pin);
  await page.getByRole('button', { name: /Authenticate & Open Portal/ }).click();
}

export async function signInToDashboard(page: Page) {
  await signIn(page);
  await expect(page.getByRole('heading', { name: 'Clinical Operations Command Center' })).toBeVisible();
}

export async function registerPatient(page: Page, name: string, gender = 'MALE') {
  await page.goto('/');
  await page.getByRole('button', { name: '+ Register Patient' }).click();
  await field(page, 'Full Name *').fill(name);
  await field(page, 'Gender *').selectOption(gender);
  await field(page, 'Phone Number *').fill('9000000001');
  await page.getByRole('button', { name: /Save & Register/ }).click();
  await expect(row(page, name)).toBeVisible();
}

export async function openChart(page: Page, name: string) {
  await page.goto('/');
  await row(page, name).getByRole('button', { name: /Open EHR Chart/ }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();
}

export async function admit(page: Page, name: string, roomNumber: string) {
  await openChart(page, name);
  await page.getByRole('button', { name: /Admit to IPD Ward/ }).click();
  const select = field(page, 'Select Available Room / Bed');
  const value = await select.locator('option', { hasText: `Room ${roomNumber} -` }).getAttribute('value');
  await select.selectOption(value!);
  await page.getByRole('button', { name: /Confirm Admission/ }).click();
  await expect(page.getByText(`Patient admitted to Room ${roomNumber}`)).toBeVisible();
}

export async function openIpd(page: Page, name: string) {
  await openChart(page, name);
  await page.getByRole('button', { name: /Open IPD Command Center/ }).click();
  await expect(page.getByRole('button', { name: /Shift Vitals/ })).toBeVisible();
}

export async function scheduleTherapy(page: Page, procedure: string) {
  await page.getByRole('button', { name: /Panchakarma Schedule/ }).click();
  await field(page, 'Procedure Name').selectOption({ label: procedure });
  await page.getByRole('button', { name: /^Schedule/ }).click();
  await expect(page.getByText('Panchakarma therapy scheduled')).toBeVisible();
}

export async function orderMeal(page: Page, directives: string) {
  await page.getByRole('button', { name: /Kitchen Diet/ }).click();
  await field(page, 'Kitchen Directives').fill(directives);
  await page.getByRole('button', { name: /^Dispatch/ }).click();
  await expect(row(page, directives)).toBeVisible();
}

export async function discharge(page: Page, name: string) {
  await openIpd(page, name);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: /Process NABH Discharge/ }).click();
  await expect(page).toHaveURL(/\/billing$/);
}
