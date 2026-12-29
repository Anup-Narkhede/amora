import { admit, discharge, expect, openChart, row, signIn, signInToDashboard, test } from './helpers';

test('a doctor saves a plan, prescribes it, and the kitchen gets each day', async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => { window.print = () => {}; });
  await signInToDashboard(page);
  await page.goto('/menus');
  await page.getByRole('button', { name: 'Add diet plan' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Plan name').fill('Light diet');
  await dialog.getByLabel('Days').fill('2');
  await dialog.getByLabel('Advice').fill('Warm water only');
  await dialog.getByLabel(/^Lunch.*day 1/).selectOption('Something else');
  await dialog.getByLabel(/What to prepare for Lunch.*day 1/).fill('Rice gruel');
  await dialog.getByLabel(/^Dinner.*day 1/).selectOption('Mung Yusha');
  await dialog.getByRole('button', { name: 'Same as day 1' }).click();
  await expect(dialog.getByLabel(/^Dinner.*day 2/)).toHaveValue(/.+/);
  await dialog.getByLabel(/^Lunch.*day 2/).selectOption('Nothing');
  await dialog.getByRole('button', { name: 'Save plan' }).click();
  await expect(row(page, 'Light diet')).toContainText('Warm water only');

  await admit(page, 'Ekta Tyagi', '101');
  await page.getByRole('button', { name: 'Prescribe diet' }).click();
  await expect(dialog.getByText('each meal goes to the kitchen on its day')).toBeVisible();
  // Changed for this patient only.
  await dialog.getByLabel(/What to prepare for Lunch.*day 1/).fill('Thin rice gruel');
  await dialog.getByRole('button', { name: 'Prescribe', exact: true }).click();
  const plan = page.getByRole('article', { name: 'Diet plan Light diet' });
  await expect(plan).toContainText('Kitchen makes it');
  await expect(plan).toContainText('Thin rice gruel');

  await page.goto('/kitchen');
  await page.getByRole('tab', { name: 'Tomorrow' }).click();
  await expect(row(page, 'Thin rice gruel')).toContainText('Note: Warm water only');
  await expect(row(page, 'Mung Yusha')).toBeVisible();

  // Home: the kitchen stops, and the rest can be printed.
  await discharge(page, 'Ekta Tyagi');
  await openChart(page, 'Ekta Tyagi');
  await expect(plan).toContainText('At home');
  await plan.getByRole('button', { name: 'Print Light diet' }).click();
  await expect(page.locator('[data-print-area]')).toContainText('Thin rice gruel');
  await expect(page.locator('[data-print-area]')).toContainText('Warm water only');
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await plan.getByRole('button', { name: 'Stop Light diet' }).click();
  await page.getByRole('button', { name: 'Stop diet plan' }).click();
  await expect(plan).toContainText('Stopped');
  await expect(plan.getByRole('button', { name: 'Print Light diet' })).toHaveCount(0);
});

test('a nurse sees diet plans but cannot prescribe', async ({ page }) => {
  await signIn(page, '1234', 'Priya');
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await openChart(page, 'Ekta Tyagi');
  await expect(page.getByText('Only doctors can prescribe one.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prescribe diet' })).toHaveCount(0);
});

test('the prescribe form fits on a phone', async ({ page }) => {
  await signInToDashboard(page);
  await page.setViewportSize({ width: 360, height: 740 });
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'Prescribe diet' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Plan name').fill('Home diet');
  await dialog.getByLabel(/^Dinner.*day 1/).selectOption('Mung Yusha');
  const cutOff = () => page.evaluate(() => [...document.querySelectorAll('[role=dialog] *, main article > *')]
    .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1 && !element.closest('.overflow-x-auto, .sr-only')).length);
  expect(await cutOff()).toBe(0);
  await dialog.getByRole('button', { name: 'Prescribe', exact: true }).click();
  await expect(page.getByRole('article', { name: 'Diet plan Home diet' })).toContainText('At home');
  expect(await cutOff()).toBe(0);
});
