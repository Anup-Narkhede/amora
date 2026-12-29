import { expect, test } from '@playwright/test';
import { signInToDashboard } from './helpers';

const PAGES: [path: string, heading: RegExp][] = [
  ['/', /Clinical Operations Command Center/],
  ['/patients', /Patient Directory/],
  ['/appointments', /Therapy Scheduler/],
  ['/prescriptions', /Prescriptions/],
  ['/panchakarma', /Panchakarma Protocol Tracker/],
  ['/treatments', /Treatment/],
  ['/inventory', /Pharmacy/],
  ['/billing', /Billing Ledger/],
  ['/reports', /Financial/],
  ['/kitchen', /Kitchen/],
  ['/rooms', /Rooms/],
  ['/staff', /Staff/],
  ['/staff-access', /Staff Access/],
  ['/therapist', /Therapist/],
  ['/settings', /Hospital Branding/],
  ['/patients/ekta-tyagi-001', /Ekta Tyagi/],
  ['/ipd/ekta-tyagi-001', /Ekta Tyagi/],
];

// Split in two so they can run side by side.
for (const [part, pages] of [PAGES.slice(0, 9), PAGES.slice(9)].entries()) {
  test(`every page opens without errors (part ${part + 1})`, async ({ page }) => {
    test.setTimeout(120_000);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`);
    });
    await signInToDashboard(page);
    for (const [path, heading] of pages) {
      await page.goto(path);
      await expect(page.locator('main').getByRole('heading', { name: heading }).first(), path).toBeVisible();
    }
    expect(errors).toEqual([]);
  });
}
