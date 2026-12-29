import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, signInToDashboard, test } from './helpers';

const PAGES = [
  '/', '/patients', '/appointments', '/prescriptions', '/panchakarma', '/therapist', '/kitchen', '/menus', '/rooms', '/billing', '/claims',
  '/reports', '/inventory', '/treatments', '/staff', '/staff-access', '/audit', '/settings', '/patients/UHID-2026-0001', '/ipd/UHID-2026-0001',
];

/** Contrast, labels, headings and roles, to WCAG 2.1 AA. */
async function problems(page: Page): Promise<string[]> {
  await page.waitForLoadState('networkidle'); // buttons fade in as their data arrives
  // Colours are only settled once fades have finished.
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((item) => item.effect?.getTiming().iterations !== Infinity).map((item) => item.finished)));
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations.flatMap((rule) => rule.nodes.map((node) => `${rule.id}: ${node.target.join(' ')} – ${node.any[0]?.message ?? rule.help}`));
}

for (const theme of ['light', 'dark']) {
  test(`every page meets accessibility checks in ${theme} mode`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.addInitScript((value) => localStorage.setItem('theme', value), theme);
    await page.goto('/login');
    await expect(page.getByLabel('Staff member')).toContainText('Vivek Tyagi');
    const found: Record<string, string[]> = { '/login': await problems(page) };
    await signInToDashboard(page);
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0);
      found[path] = await problems(page);
    }
    await page.goto('/billing');
    await page.getByRole('button', { name: 'New invoice' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    found['new invoice form'] = await problems(page);
    await page.goto('/patients/UHID-2026-0001');
    await page.getByRole('button', { name: 'Prescribe diet' }).click();
    await page.getByLabel('Plan name').fill('Light diet');
    await page.getByLabel(/^Dinner.*day 1/).selectOption('Mung Yusha');
    found['diet plan form'] = await problems(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Prescribe', exact: true }).click();
    await expect(page.getByRole('article', { name: 'Diet plan Light diet' })).toBeVisible();
    found['diet plan'] = await problems(page);
    // Booked twice at the same time, so the warning shows.
    await page.goto('/appointments');
    for (const time of [1, 2]) {
      await page.getByRole('button', { name: 'Book appointment' }).click();
      await page.getByLabel('Start time').fill('10:00');
      await page.getByLabel('Where').selectOption({ index: 1 });
      if (time === 1) await page.getByRole('dialog').getByRole('button', { name: 'Book appointment' }).click();
      if (time === 1) await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await expect(page.getByText('This overlaps another booking')).toBeVisible();
    found['appointment form with a warning'] = await problems(page);
    expect(Object.fromEntries(Object.entries(found).filter(([, list]) => list.length > 0))).toEqual({});
  });
}
