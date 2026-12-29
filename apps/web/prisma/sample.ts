import { addInvoice } from '../features/billing/server';
import { addFollowUp, addInsurer, addPayment, savePolicy, updateClaim } from '../features/claims/server';
import type { ClaimStatus } from '../features/claims/types';
import { addPatient } from '../features/patients/server';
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

/** Claims at every stage: [patient, insurer, bill, insurer's part, stage, days since sent, days to next reminder] */
const CLAIMS: [string, string, number, number, ClaimStatus, number, number][] = [
  ['Meera Joshi', 'Star Health', 48000, 45000, 'MARKED_PAID', 62, -4],
  ['Suresh Kale', 'Medi Assist TPA', 82000, 76000, 'SENT', 41, -1],
  ['Asha Rao', 'Star Health', 36500, 36500, 'QUERY', 18, 0],
  ['Vijay Pawar', 'HDFC ERGO', 27000, 25000, 'SENT', 9, 5],
  ['Kiran Deshmukh', 'Medi Assist TPA', 54000, 50000, 'READY', 0, 0],
  ['Nita Shinde', 'HDFC ERGO', 31000, 30000, 'SETTLED', 70, 0],
  ['Prakash More', 'Star Health', 22000, 20000, 'SETTLED', 95, 0],
  ['Leela Kulkarni', 'Medi Assist TPA', 40000, 38000, 'REJECTED', 50, 0],
];

async function addClaims() {
  if ((await prisma.claim.count({ where: { hospitalId: ID } })) > 0) return;
  const actor = { hospitalId: ID, staffName: 'Dr. Vivek Tyagi' };
  const today = todayLocal();
  const insurers = new Map<string, string>();
  for (const name of ['Star Health', 'Medi Assist TPA', 'HDFC ERGO']) {
    const email = `claims@${name.toLowerCase().replace(/ /g, '')}.example`;
    insurers.set(name, (await addInsurer(prisma, ID, { name, email, phone: '', followUpDays: 7 })).id);
  }
  for (const [name, insurer, bill, share, status, age, reminder] of CLAIMS) {
    const patient = await addPatient(prisma, ID, { fullName: name, phone: '9000000000', gender: 'FEMALE' });
    const policyNo = `POL-${1000 + age * 7}`;
    await savePolicy(prisma, ID, patient.id, { insurerId: insurers.get(insurer)!, policyNo, memberId: '', validUntil: '' });
    const { invoice } = await addInvoice(prisma, actor, {
      patientId: patient.id, patientName: name, insuranceAmount: share, paymentMode: 'Cash',
      items: [{ description: 'Panchakarma Therapy Package', amount: bill }],
    });
    const id = invoice.claimId!;
    const sent = addDays(today, -age);
    await prisma.invoice.update({ where: { id: invoice.id }, data: { date: toDbDate(sent), createdAt: toDbDate(sent) } });
    if (status === 'READY') continue;
    await addFollowUp(prisma, actor, id, { kind: 'EMAIL', note: 'Claim and discharge papers sent.', nextFollowUp: addDays(today, 7) });
    await prisma.claim.update({ where: { id }, data: { sentOn: toDbDate(sent), createdAt: toDbDate(sent) } });
    if (status === 'SETTLED') {
      const date = addDays(sent, Math.round(age / 2));
      await addPayment(prisma, actor, id, { amount: share * 0.9, tds: share * 0.1, reference: `UTR${age}77`, date });
    } else {
      const note = { MARKED_PAID: 'They say it was paid last week.', QUERY: 'They want the discharge summary again.', REJECTED: 'Treatment not covered by the policy.' }[status as string] ?? '';
      await updateClaim(prisma, actor, id, { status: status as 'SENT', insurerRef: '', approvedAmount: null, nextFollowUp: addDays(today, 7), note });
      if (status !== 'REJECTED') await prisma.claim.update({ where: { id }, data: { nextFollowUp: toDbDate(addDays(today, reminder)) } });
    }
  }
}

/** Adds one extra hospital with made-up invoices and claims. Leaves every other hospital alone. */
async function main() {
  await addInvoices();
  await addClaims();
}

async function addInvoices() {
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
      items.push({ invoiceId: id, position: 0, description, amount, taxable: amount });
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
