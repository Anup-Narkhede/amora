import { todayLocal } from '@/lib/dates';
import { prisma, toDbDate } from '@/lib/server/db';
import { admit, expect, openIpd, orderMeal, registerPatient, row, signInToDashboard, test } from './helpers';

const PAGES: [path: string, heading: string][] = [
  ['/', 'Dashboard'],
  ['/patients', 'Patients'],
  ['/appointments', 'Appointments'],
  ['/prescriptions', 'Prescriptions'],
  ['/panchakarma', 'Panchakarma'],
  ['/therapist', 'Therapy schedule'],
  ['/kitchen', 'Kitchen'],
  ['/menus', 'Menus'],
  ['/rooms', 'Rooms'],
  ['/billing', 'Billing'],
  ['/claims', 'Insurance claims'],
  ['/reports', 'Reports'],
  ['/inventory', 'Inventory'],
  ['/treatments', 'Treatments'],
  ['/staff', 'Staff'],
  ['/staff-access', 'Staff access'],
  ['/audit', 'Activity log'],
  ['/settings', 'Settings'],
  ['/patients/UHID-2026-0001', 'Ekta Tyagi'],
  ['/ipd/UHID-2026-0001', 'Ekta Tyagi'],
];

const SCREENS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'tablet', width: 820, height: 1180 },
  { name: 'phone', width: 360, height: 740 },
];

for (const { name, ...viewport } of SCREENS) {
  test(`every page works and fits on a ${name}`, async ({ page, hospitalId }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(viewport);
    await prisma.appointment.create({
      data: {
        id: `${hospitalId}-visit`, hospitalId, patientName: 'Lakshmi Venkataraman Subramanian', uhid: 'PAT-WALKIN', appointmentType: 'Abhyanga & Swedana', date: toDbDate(todayLocal()),
        startTime: '10:00', endTime: '11:00', therapistOrDoctor: 'Dr. Vivek Tyagi', place: 'THERAPY_ROOM', placeName: 'Therapy Room 1',
      },
    });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(`${page.url()}: ${error.message}`));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(`${page.url()}: ${message.text()}`);
    });
    await signInToDashboard(page);
    for (const [path, heading] of PAGES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { name: heading, level: 1, exact: true }), path).toBeVisible();
      await expect(page.getByRole('status', { name: /Loading/ }), path).toHaveCount(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
    }
    expect(errors).toEqual([]);
  });
}

test('long names and full charts are not cut off on a phone', async ({ page }) => {
  const name = 'Lakshmi Venkataraman Subramanian Iyer';
  await page.setViewportSize({ width: 360, height: 740 });
  await signInToDashboard(page);
  await registerPatient(page, name, 'FEMALE');
  await admit(page, name, '101');
  await openIpd(page, name);
  await orderMeal(page, 'Mung Yusha with Laja Manda, without salt, served warm twice a day');
  const chart = new URL(page.url()).pathname;
  for (const path of ['/patients', chart, chart.replace('/ipd/', '/patients/'), '/kitchen', '/rooms']) {
    await page.goto(path);
    await expect(page.getByText(name).or(row(page, name)).first()).toBeVisible();
    const cutOff = await page.evaluate(() =>
      [...document.querySelectorAll('main *')]
        .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1 && !element.closest('.sr-only'))
        .map((element) => element.textContent?.slice(0, 60))
    );
    expect(cutOff, path).toEqual([]);
  }
  // The last tab must be usable, not hidden behind the form.
  await page.goto(chart);
  await page.getByRole('tab', { name: /Round notes/ }).click();
  await expect(page.getByLabel('SOAP note')).toBeVisible();
});

test('the menu works on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signInToDashboard(page);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Kitchen' }).click();
  await expect(page.getByRole('heading', { name: 'Kitchen', level: 1 })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('dark mode is remembered', async ({ page }) => {
  await signInToDashboard(page);
  await page.getByRole('button', { name: 'Switch between light and dark' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});
