import { admit, discharge, expect, openChart, openIpd, addTherapy, row, signInToDashboard, test } from './helpers';

test('an insurance claim, from tagging the patient to money in the bank', async ({ page }) => {
  test.setTimeout(120_000);
  await signInToDashboard(page);

  // Tag the patient.
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'Add insurance' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Insurer name').fill('Star Health');
  await dialog.getByLabel('Claims email').fill('claims@star.example');
  await dialog.getByLabel('Policy number').fill('POL-9');
  await dialog.getByRole('button', { name: 'Save insurance' }).click();
  await expect(page.getByText('POL-9')).toBeVisible();
  await page.goto('/patients');
  await expect(row(page, 'Ekta Tyagi')).toContainText('Star Health');

  // Treat, discharge and bill: the insurer pays 1,200 of 1,500.
  await admit(page, 'Ekta Tyagi', '101');
  await openIpd(page, 'Ekta Tyagi');
  await addTherapy(page, 'Shirodhara — ₹1500 (45 Mins)');
  await discharge(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'New invoice' }).click();
  await expect(dialog.getByLabel('Bill total')).toContainText('₹1,500');
  await dialog.getByLabel('Star Health pays (₹)').fill('1200');
  await expect(dialog.getByText('Patient pays ₹300 now')).toBeVisible();
  await dialog.getByRole('button', { name: 'Save invoice' }).click();
  await expect(row(page, 'Ekta Tyagi').first()).toContainText('₹1,200 due');

  // It's on today's list. Send it, using the ready-written email.
  await page.goto('/');
  await page.getByRole('button', { name: 'Email about Ekta Tyagi' }).click();
  await expect(dialog.getByLabel('Message')).toHaveValue(/Policy number: POL-9/);
  await expect(dialog.getByRole('link', { name: 'Open in email app' })).toHaveAttribute('href', /^mailto:claims@star\.example\?subject=Claim/);
  await dialog.getByRole('button', { name: "I've sent it" }).click();
  await expect(page.getByText('Email recorded.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Email about Ekta Tyagi' })).toHaveCount(0);

  // The insurer says it paid, but the money isn't there.
  await page.goto('/claims');
  await page.getByRole('link', { name: 'Ekta Tyagi' }).click();
  await page.getByRole('button', { name: 'Update' }).click();
  await dialog.getByLabel('Stage').selectOption('Insurer says paid');
  await dialog.getByRole('button', { name: 'Save update' }).click();
  await expect(page.getByText(/says this is paid, but ₹1,200/)).toBeVisible();
  await page.getByRole('button', { name: 'Email insurer' }).click();
  await expect(dialog.getByLabel('Message')).toHaveValue(/bank reference \(UTR\)/);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await page.goto('/claims');
  await expect(page.locator('dl', { hasText: 'They say paid, not received' })).toContainText('₹1,200');

  // The money arrives, with tax held back.
  await page.getByRole('link', { name: 'Ekta Tyagi' }).click();
  await page.getByRole('button', { name: 'Record money' }).click();
  await dialog.getByLabel('Amount in your bank (₹)').fill('1080');
  await dialog.getByLabel('TDS held back (₹)').fill('120');
  await dialog.getByLabel('Bank reference (UTR)').fill('UTR-55');
  await dialog.getByRole('button', { name: 'Record payment' }).click();
  await expect(page.getByText('Claim closed')).toBeVisible();
  await expect(page.getByText(/UTR UTR-55\. Claim settled/)).toBeVisible();

  await page.goto('/reports');
  await expect(page.locator('dl', { hasText: /^Income 2/ })).toContainText('₹4,180'); // 2,800 demo + 300 + 1,080
  await expect(page.getByRole('figure', { name: /payment method/ })).toContainText('Insurance');
});

test('claims fit on a phone', async ({ page }) => {
  await signInToDashboard(page);
  await openChart(page, 'Ekta Tyagi');
  await page.getByRole('button', { name: 'Add insurance' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Insurer name').fill('United India Insurance Company Limited (Medi Assist TPA)');
  await dialog.getByLabel('Policy number').fill('POL-2026-0000-1234-5678-ABCD-EFGH');
  await dialog.getByRole('button', { name: 'Save insurance' }).click();
  await page.getByRole('button', { name: 'Request approval' }).click();
  await dialog.getByLabel('Estimated cost (₹)').fill('125000');
  await dialog.getByRole('button', { name: 'Track approval' }).click();
  await page.getByRole('link', { name: 'Ekta Tyagi' }).click();
  await expect(page.getByText('₹1,25,000 estimated')).toBeVisible();
  const claim = new URL(page.url()).pathname;
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of [claim, '/claims', '/patients', '/patients/UHID-2026-0001']) {
    await page.goto(path);
    await expect(page.getByRole('status', { name: /Loading/ })).toHaveCount(0);
    await expect(page.getByText('Ekta Tyagi').first()).toBeVisible();
    const cutOff = await page.evaluate(() =>
      [...document.querySelectorAll('main *')]
        .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1 && !element.closest('.sr-only'))
        .map((element) => element.textContent?.slice(0, 60))
    );
    expect(cutOff, path).toEqual([]);
  }
});
