import { NextRequest } from 'next/server';
import { afterAll } from 'vitest';
import * as claimPayment from '@/app/api/claim-payments/[id]/route';
import * as claims from '@/app/api/claims/route';
import * as claim from '@/app/api/claims/[id]/route';
import * as closeClaim from '@/app/api/claims/[id]/close/route';
import * as followUps from '@/app/api/claims/[id]/follow-ups/route';
import * as payments from '@/app/api/claims/[id]/payments/route';
import * as hospitals from '@/app/api/hospitals/route';
import * as logins from '@/app/api/hospitals/[id]/staff/route';
import * as income from '@/app/api/income/route';
import * as insurers from '@/app/api/insurers/route';
import * as insurer from '@/app/api/insurers/[id]/route';
import * as inventory from '@/app/api/inventory/route';
import * as inventoryItem from '@/app/api/inventory/[id]/route';
import * as invoices from '@/app/api/invoices/route';
import * as mealOrders from '@/app/api/meal-orders/route';
import * as mealOrder from '@/app/api/meal-orders/[id]/route';
import * as panchakarma from '@/app/api/panchakarma/route';
import * as protocol from '@/app/api/panchakarma/[id]/route';
import * as patients from '@/app/api/patients/route';
import * as patient from '@/app/api/patients/[id]/route';
import * as admission from '@/app/api/patients/[id]/admission/route';
import * as billable from '@/app/api/patients/[id]/billable/route';
import * as care from '@/app/api/patients/[id]/care/route';
import * as consultations from '@/app/api/patients/[id]/consultations/route';
import * as diets from '@/app/api/patients/[id]/diets/route';
import * as insurance from '@/app/api/patients/[id]/insurance/route';
import * as soapNotes from '@/app/api/patients/[id]/soap-notes/route';
import * as therapies from '@/app/api/patients/[id]/therapies/route';
import * as vitals from '@/app/api/patients/[id]/vitals/route';
import * as rooms from '@/app/api/rooms/route';
import * as room from '@/app/api/rooms/[id]/route';
import * as schedule from '@/app/api/schedule/route';
import * as session from '@/app/api/session/route';
import * as settings from '@/app/api/settings/route';
import * as staff from '@/app/api/staff/route';
import * as staffMember from '@/app/api/staff/[id]/route';
import { prisma } from '@/lib/server/db';
import { createDemoHospital } from '@/lib/server/seed';

/** Every route, with :id where the path takes one. */
const routes: Record<string, Record<string, unknown>> = {
  'claim-payments/:id': claimPayment, claims, 'claims/:id': claim, 'claims/:id/close': closeClaim,
  'claims/:id/follow-ups': followUps, 'claims/:id/payments': payments, income, insurers, 'insurers/:id': insurer,
  'patients/:id/insurance': insurance, hospitals, 'hospitals/:id/staff': logins, inventory, 'inventory/:id': inventoryItem, invoices,
  'meal-orders': mealOrders, 'meal-orders/:id': mealOrder, panchakarma, 'panchakarma/:id': protocol,
  patients, 'patients/:id': patient, 'patients/:id/admission': admission, 'patients/:id/billable': billable,
  'patients/:id/care': care, 'patients/:id/consultations': consultations, 'patients/:id/diets': diets,
  'patients/:id/soap-notes': soapNotes, 'patients/:id/therapies': therapies, 'patients/:id/vitals': vitals,
  rooms, 'rooms/:id': room, schedule, session, settings, staff, 'staff/:id': staffMember,
};

export interface Reply {
  status: number;
  // Tests check the shape themselves.
  data: any;
}

/** Calls a route the way the browser would. */
export class Client {
  cookie = '';

  async call(method: string, path: string, body?: unknown): Promise<Reply> {
    const [pathname] = path.split('?');
    const parts = pathname.split('/');
    const id = parts[1];
    const name = parts.map((part, index) => (index === 1 ? ':id' : part)).join('/');
    const handler = routes[name]?.[method] as (request: NextRequest, args: object) => Promise<Response>;
    if (!handler) throw new Error(`No route for ${method} ${path}`);
    const request = new NextRequest(`http://localhost/api/${path}`, {
      method,
      headers: { cookie: this.cookie },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const response = await handler(request, { params: Promise.resolve({ id }) });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) this.cookie = setCookie.split(';')[0];
    return { status: response.status, data: await response.json() };
  }

  get = (path: string) => this.call('GET', path);
  post = (path: string, body: unknown = {}) => this.call('POST', path, body);

  async signIn(hospitalId: string, staffName: string, pin = '1234'): Promise<Reply> {
    const { data } = await this.get(`hospitals/${hospitalId}/staff`);
    const match = data.find((item: { label: string }) => item.label.includes(staffName));
    return this.post('session', { hospitalId, staffId: match.id, pin });
  }
}

const created: string[] = [];
afterAll(async () => {
  await prisma.hospital.deleteMany({ where: { id: { in: created } } });
  await prisma.$disconnect();
});

/** A fresh demo hospital, and a client signed in to it. */
export async function demoHospital(staffName = 'Vivek Tyagi') {
  const hospitalId = `api-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  created.push(hospitalId);
  await createDemoHospital(prisma, hospitalId);
  const client = new Client();
  await client.signIn(hospitalId, staffName);
  const patientId = async (name: string) =>
    (await client.get('patients')).data.find((item: { fullName: string }) => item.fullName === name).id as string;
  const roomId = async (number: string) =>
    (await client.get('rooms')).data.find((item: { roomNumber: string }) => item.roomNumber === number).id as string;
  return { hospitalId, client, patientId, roomId };
}
