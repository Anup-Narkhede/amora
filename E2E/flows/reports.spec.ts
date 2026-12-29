import { prisma, toDbDate } from '@/lib/server/db';
import { expect, row, signInToDashboard, test } from './helpers';

const invoice = (hospitalId: string, date: string, description: string, amount: number, paymentMode: string) => {
  const id = `${hospitalId}-${date}-${description}`;
  return prisma.invoice.create({
    data: {
      id, hospitalId, invoiceNo: id, patientName: 'A', amount, status: 'PAID', paymentMode, date: toDbDate(date),
      items: { create: [{ position: 0, description, amount, taxable: amount }] },
    },
  });
};

test('shows growth by month, quarter and year, and what the income is made of', async ({ page, hospitalId }) => {
  await page.clock.setFixedTime(new Date('2026-08-15T06:00:00Z'));
  await prisma.invoice.deleteMany({ where: { hospitalId } });
  await Promise.all([
    invoice(hospitalId, '2025-08-10', 'Shirodhara', 1000, 'Cash'),
    invoice(hospitalId, '2025-08-20', 'Shirodhara', 5000, 'Cash'), // later in the month than "today", so not compared yet
    invoice(hospitalId, '2026-05-05', 'Consultation', 300, 'UPI / QR'),
    invoice(hospitalId, '2026-08-10', 'Shirodhara', 1500, 'Card'),
  ]);
  await signInToDashboard(page);
  await page.goto('/billing');
  await page.getByRole('link', { name: 'Growth and analysis' }).click();

  const income = page.locator('dl', { hasText: 'Income 2026–27' });
  await expect(income).toContainText('₹1,800');
  await expect(income).toContainText('Up 80%');
  await expect(row(page, 'Aug 2026')).toContainText('Up 50%');
  await expect(page.getByRole('figure', { name: /Bar chart/ }).getByRole('listitem')).toHaveText(['2025–26', '2026–27']);
  await expect(row(page, 'Sep 2026')).toHaveCount(0);

  const services = page.getByRole('figure', { name: /by service/ });
  await expect(services.getByRole('listitem').filter({ hasText: 'Shirodhara' })).toContainText('₹1,50083%');
  await expect(services.locator('.recharts-pie-sector')).toHaveCount(2);
  await expect(page.getByRole('figure', { name: /payment method/ }).getByRole('listitem')).toHaveText([/Card/, /UPI/]);

  await page.getByRole('radio', { name: 'Quarterly' }).click();
  await expect(row(page, 'Q1 Apr–Jun')).toContainText('₹300');
  await expect(row(page, 'Q2 Jul–Sep')).toContainText('₹1,500');

  await page.getByRole('radio', { name: 'Yearly' }).click();
  await expect(row(page, '2025–26')).toContainText('₹6,000');
  await expect(row(page, '2026–27')).toContainText('so far');

  await page.getByLabel('Financial year (April to March)').selectOption('2025–26');
  await expect(page.locator('dl', { hasText: 'Income 2025–26' })).toContainText('₹6,000');
});

test('works for a hospital with no income', async ({ page, hospitalId }) => {
  await prisma.invoice.deleteMany({ where: { hospitalId } });
  await signInToDashboard(page);
  await page.goto('/reports');
  await expect(page.getByText('No income in this year.')).toHaveCount(2);
  await expect(page.getByText('None yet')).toBeVisible();
});
