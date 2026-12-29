import { expect, test } from '@playwright/test';
import { signInToDashboard } from './helpers';

test('B9: "today" follows Indian time, not UTC', async ({ page }) => {
  // 2:00 am on 11 Nov in India is still 10 Nov in UTC.
  await page.clock.setFixedTime(new Date('2026-11-10T20:30:00Z'));
  await signInToDashboard(page);
  await page.goto('/appointments');
  await expect(page.locator('input[type=date]').first()).toHaveValue('2026-11-11');
});
