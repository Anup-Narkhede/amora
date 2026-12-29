import { nextNumber } from '../lib/ids';
import { prisma, toDbDate } from '../lib/server/db';
import { createDemoHospital } from '../lib/server/seed';
import { addDays, todayLocal } from '../lib/dates';

const ID = 'sample-hospital';
const DAYS = 820;
const SERVICES: [name: string, price: number, weight: number][] = [
  ['Naadi Pariksha & Consultation', 300, 40],
  ['Abhyangam & Swedanam', 1500, 20],
  ['Shirodhara Session', 2500, 14],
  ['Panchakarma Therapy Package', 3000, 10],
  ['Nasya', 700, 9],
  ['Basti Karma', 1000, 7],
];
const PAYMENTS = ['UPI / QR', 'UPI / QR', 'UPI / QR', 'Cash', 'Cash', 'Card'];

/** The same "random" numbers every time, so the sample always looks alike. */
function numbers(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** Adds one extra hospital with made-up invoices. Leaves every other hospital alone. */
async function main() {
  if (await prisma.hospital.findUnique({ where: { id: ID } })) return;
  await createDemoHospital(prisma, ID, 'Sample Hospital (made-up figures)');
  await prisma.invoice.deleteMany({ where: { hospitalId: ID } });

  const random = numbers(7);
  const pick = () => {
    let point = random() * SERVICES.reduce((sum, [, , weight]) => sum + weight, 0);
    return SERVICES.find(([, , weight]) => (point -= weight) < 0) ?? SERVICES[0];
  };
  const numbersUsed: Record<string, string> = {};
  const invoices = [];
  const items = [];
  const first = addDays(todayLocal(), -DAYS);
  for (let day = 0; day <= DAYS; day++) {
    const date = addDays(first, day);
    const month = Number(date.slice(5, 7));
    // Steady growth, with a busier monsoon, the traditional season for Panchakarma.
    const busy = (1 + day / 700) * ([7, 8, 9].includes(month) ? 1.4 : 1);
    const count = Math.floor(random() * 2.4 * busy);
    for (let index = 0; index < count; index++) {
      const [description, amount] = pick();
      const prefix = `INV-${date.slice(0, 4)}-`;
      const invoiceNo = nextNumber(prefix, [numbersUsed[prefix]], 3);
      numbersUsed[prefix] = invoiceNo;
      const id: string = `${ID}-${invoices.length}`;
      invoices.push({
        id, hospitalId: ID, invoiceNo, patientName: `Sample patient ${1 + Math.floor(random() * 400)}`, amount,
        status: 'PAID', paymentMode: PAYMENTS[Math.floor(random() * PAYMENTS.length)], date: toDbDate(date),
        createdAt: new Date(toDbDate(date).getTime() + index * 60_000),
      });
      items.push({ invoiceId: id, position: 0, description, amount });
    }
  }
  await prisma.invoice.createMany({ data: invoices });
  await prisma.invoiceItem.createMany({ data: items });
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
