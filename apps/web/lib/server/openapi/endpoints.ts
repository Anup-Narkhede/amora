import { z, type ZodType } from 'zod';
import * as diets from '@/features/diet-plans/server';
import * as appointments from '@/features/appointments/server';
import * as billing from '@/features/billing/server';
import * as claims from '@/features/claims/server';
import * as hospitals from '@/features/hospitals/server';
import * as inventory from '@/features/inventory/server';
import * as ipd from '@/features/ipd/server';
import * as menus from '@/features/menus/server';
import * as panchakarma from '@/features/panchakarma/server';
import * as patients from '@/features/patients/server';
import * as prescriptions from '@/features/prescriptions/server';
import * as rooms from '@/features/rooms/server';
import { auditQuery } from '@/features/audit/server';
import { licenseInput } from '@/features/license/server';
import { pinChangeInput, signInInput } from '@/features/session/input';
import * as staff from '@/features/staff/server';
import * as therapyRooms from '@/features/therapy-rooms/server';
import * as treatments from '@/features/treatments/server';
import { isoDate } from '../fields';
import * as replies from './replies';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Endpoint {
  method: Method;
  /** With {id} where the address takes one. */
  path: string;
  tag: string;
  summary: string;
  details?: string;
  body?: ZodType;
  query?: Record<string, { schema: ZodType; description: string }>;
  reply: ZodType;
  /** Works without signing in. */
  isPublic?: boolean;
}

type Rest = Omit<Endpoint, 'method' | 'path' | 'tag' | 'summary' | 'reply'>;
const group = (tag: string) => (method: Method, path: string, summary: string, reply: ZodType, rest: Rest = {}): Endpoint =>
  ({ method, path, tag, summary, reply, ...rest });

const signIn = group('Sign-in');
const setup = group('Hospital and staff');
const patient = group('Patients');
const inpatient = group('Inpatient care');
const daily = group('Appointments and therapy');
const stock = group('Rooms, treatments and stock');
const money = group('Billing and income');
const claim = group('Insurance claims');
const system = group('System');

/** Every API route. A test fails when one is missing or no longer exists. */
export const endpoints: Endpoint[] = [
  signIn('GET', '/session', 'Who is signed in', replies.session.nullable(), { isPublic: true, details: 'Null when signed out.' }),
  signIn('POST', '/session', 'Sign in', replies.none, { isPublic: true, body: signInInput, details: 'Sets a cookie that lasts 12 hours. Find the IDs with the two lists below. After 5 wrong PINs, that person is locked for 15 minutes.' }),
  signIn('DELETE', '/session', 'Sign out', replies.none, { isPublic: true }),
  signIn('POST', '/session/pin', 'Change your own PIN', replies.none, { body: pinChangeInput, details: 'Signs you out on every other device.' }),
  signIn('GET', '/hospitals', 'Find a hospital by its code', z.array(replies.hospital), {
    isPublic: true,
    query: { code: { schema: z.string(), description: 'While developing, leave it out to list every hospital.' } },
  }),
  signIn('GET', '/hospitals/{id}/staff', 'List who can sign in to a hospital', z.array(replies.staffLogin), { isPublic: true }),

  setup('POST', '/hospitals', 'Add a hospital', replies.hospital, { body: hospitals.hospitalInput, details: 'It starts empty, with one administrator. Doctors and administrators only.' }),
  setup('GET', '/settings', "Get the hospital's details", replies.facility),
  setup('PUT', '/settings', "Change the hospital's details", replies.facility, { body: hospitals.settingsInput, details: 'Doctors and administrators only.' }),
  setup('PUT', '/license', 'Enter a license key', replies.license, { body: licenseInput, details: 'Doctors and administrators only.' }),
  setup('GET', '/audit', 'Read the activity log', replies.auditPage, {
    details: 'Doctors and administrators only.',
    query: Object.fromEntries(
      Object.entries({
        kind: 'One kind of entry', staffId: 'One person', patientId: 'One patient', date: 'One day', before: 'Older than this',
      }).map(([name, description]) => [name, { schema: auditQuery.shape[name as keyof typeof auditQuery.shape], description }])
    ),
  }),
  setup('GET', '/staff', 'List staff', z.array(replies.staff)),
  setup('POST', '/staff', 'Add a member of staff', replies.staff, { body: staff.staffInput }),
  setup('PATCH', '/staff/{id}', "Change someone's PIN or permissions", replies.staff, { body: staff.staffChange }),
  setup('DELETE', '/staff/{id}', 'Remove a member of staff', replies.none, { details: 'The last doctor or administrator can\'t be removed.' }),

  patient('GET', '/patients', 'List patients', z.array(replies.patient), { details: 'Newest first.' }),
  patient('POST', '/patients', 'Register a patient', replies.patient, { body: ipd.newPatientInput, details: 'The UHID is assigned automatically.' }),
  patient('GET', '/patients/{id}', 'Get a patient', replies.patient, { details: 'Takes an ID or a UHID.' }),
  patient('GET', '/patients/{id}/consultations', 'List consultations', z.array(replies.consultation)),
  patient('POST', '/patients/{id}/consultations', 'Add a consultation', replies.consultation, { body: patients.consultationInput, details: 'Doctors only.' }),
  patient('GET', '/prescriptions', 'List prescriptions', z.array(replies.prescription)),
  patient('POST', '/prescriptions', 'Issue a prescription', replies.prescription, { body: prescriptions.prescriptionInput, details: 'Doctors only.' }),

  inpatient('POST', '/patients/{id}/admission', 'Admit a patient to a room', replies.admission, { body: ipd.admissionInput }),
  inpatient('DELETE', '/patients/{id}/admission', 'Discharge a patient', replies.patient, { details: 'Frees the bed and marks the bill as due.' }),
  inpatient('GET', '/patients/{id}/care', 'Get the inpatient chart', replies.care),
  patient('GET', '/patients/{id}/vitals', "List a patient's readings", z.array(replies.vitals)),
  inpatient('POST', '/patients/{id}/vitals', 'Record vitals', replies.vitals, { body: ipd.vitalsInput, details: 'Leave a reading empty if it was not taken.' }),
  inpatient('POST', '/patients/{id}/therapies', 'Add a therapy', replies.therapy, { body: ipd.therapyInput, details: 'The price and GST come from the price list, and stay with the therapy if the list changes later.' }),
  inpatient('POST', '/patients/{id}/soap-notes', 'Add a round note', replies.soapNote, { body: ipd.soapInput, details: 'Doctors only.' }),
  inpatient('GET', '/meal-orders', 'List meals for admitted patients', z.array(replies.mealOrder), {
    query: { date: { schema: isoDate, description: 'One day only. Leave out for all days.' } },
  }),
  inpatient('POST', '/meal-orders', 'Order a meal', z.array(replies.mealOrder), {
    body: ipd.mealOrderInput,
    details: 'For one or more admitted patients: all of them or none. Answers 409 with the duplicates when someone already has that meal; send those patients in acceptedPatientIds to order another.',
  }),
  inpatient('PATCH', '/meal-orders/{id}', "Change a meal's status", replies.diet, { body: ipd.mealStatusInput }),

  inpatient('GET', '/dishes', 'List dishes', z.array(replies.dish)),
  inpatient('POST', '/dishes', 'Add a dish', replies.dish, { body: menus.dishInput }),
  inpatient('PATCH', '/dishes/{id}', 'Change a dish', replies.dish, { body: menus.dishChange, details: 'Every field to edit it, or only isAvailable to switch it on or off.' }),
  inpatient('DELETE', '/dishes/{id}', 'Delete a dish', replies.none, { details: 'Meals already ordered keep its name.' }),
  inpatient('GET', '/diet-plans', 'List saved diet plans', z.array(replies.dietPlan)),
  inpatient('POST', '/diet-plans', 'Save a diet plan', replies.dietPlan, { body: diets.dietPlanInput, details: 'Doctors only.' }),
  inpatient('PATCH', '/diet-plans/{id}', 'Change a saved diet plan', replies.dietPlan, { body: diets.dietPlanInput, details: 'Doctors only. Plans already prescribed keep their own copy.' }),
  inpatient('DELETE', '/diet-plans/{id}', 'Delete a saved diet plan', replies.none, { details: 'Doctors only. Plans already prescribed keep their own copy.' }),
  inpatient('GET', '/patients/{id}/diets', 'List diet plans prescribed for a patient', z.array(replies.patientDiet)),
  inpatient('POST', '/patients/{id}/diets', 'Prescribe a diet plan', replies.patientDiet, {
    body: diets.prescribeInput,
    details: 'Doctors only. For an admitted patient every meal is ordered from the kitchen for its day; at home nothing is. Answers 409 with the duplicates when some of the meals are already ordered; send acceptDuplicates to order them as well.',
  }),
  inpatient('PATCH', '/patient-diets/{id}', "Stop a patient's diet plan", replies.patientDiet, { body: diets.stopInput, details: 'Doctors only. Meals not delivered yet are stopped, from today on.' }),
  inpatient('GET', '/meal-times', 'List meal times', z.array(replies.mealTime)),
  inpatient('POST', '/meal-times', 'Add a meal time', replies.mealTime, { body: menus.mealTimeInput }),
  inpatient('PATCH', '/meal-times/{id}', 'Rename or move a meal time', z.array(replies.mealTime), { body: menus.mealTimeChange }),
  inpatient('DELETE', '/meal-times/{id}', 'Delete a meal time', replies.none),

  daily('GET', '/appointments', 'List appointments', z.array(replies.appointment)),
  daily('POST', '/appointments', 'Book an appointment', replies.appointment, { body: appointments.appointmentInput, details: 'Leave patientId empty for a walk-in. Answers 409 with the clashes when it overlaps another booking; send those in acceptedClashes to book anyway.' }),
  daily('PATCH', '/appointments/{id}', 'Change an appointment', replies.appointment, { body: appointments.appointmentChange, details: 'Send a status to complete, cancel or reopen it, or every field to edit it. Overlaps are answered as when booking.' }),
  daily('GET', '/panchakarma', 'List therapy courses', z.array(replies.protocol)),
  daily('POST', '/panchakarma', 'Assign a therapy course', replies.protocol, { body: panchakarma.protocolInput }),
  daily('PATCH', '/panchakarma/{id}', 'Record a completed day', replies.protocol, { body: panchakarma.protocolChange }),
  daily('GET', '/schedule', "Get the therapists' schedule", z.array(replies.scheduledTherapy)),

  stock('GET', '/rooms', 'List rooms', z.array(replies.room)),
  stock('POST', '/rooms', 'Add a room', replies.room, { body: rooms.roomInput }),
  stock('PATCH', '/rooms/{id}', 'Hold or release a room', replies.room, { body: rooms.roomChange }),
  stock('DELETE', '/rooms/{id}', 'Delete a room', replies.none, { details: 'Not possible while a patient is in it.' }),
  stock('GET', '/therapy-rooms', 'List therapy rooms', z.array(replies.therapyRoom)),
  stock('POST', '/therapy-rooms', 'Add a therapy room', replies.therapyRoom, { body: therapyRooms.therapyRoomInput }),
  stock('PATCH', '/therapy-rooms/{id}', 'Edit a therapy room', replies.therapyRoom, { body: therapyRooms.therapyRoomInput }),
  stock('DELETE', '/therapy-rooms/{id}', 'Delete a therapy room', replies.none, { details: 'Not possible while it has upcoming appointments.' }),
  stock('GET', '/treatments', 'List treatments and prices', z.array(replies.treatment)),
  stock('POST', '/treatments', 'Add a treatment', replies.treatment, { body: treatments.treatmentInput }),
  stock('PATCH', '/treatments/{id}', 'Set where a treatment can be given', replies.treatment, { body: treatments.treatmentChange }),
  stock('DELETE', '/treatments/{id}', 'Delete a treatment', replies.none),
  stock('GET', '/inventory', 'List medicines in stock', z.array(replies.inventoryItem)),
  stock('POST', '/inventory', 'Add a medicine', replies.inventoryItem, { body: inventory.inventoryInput }),
  stock('PATCH', '/inventory/{id}', 'Add or take stock', replies.inventoryItem, { body: inventory.stockChange, details: 'A negative delta takes stock out. It never goes below zero.' }),

  money('GET', '/invoices', 'List invoices', z.array(replies.invoice)),
  money('POST', '/invoices', 'Create an invoice', replies.newInvoice, {
    body: billing.invoiceInput,
    details: 'With an insuranceAmount, the patient must have insurance, and a claim is started for that part.',
  }),
  money('GET', '/patients/{id}/billable', 'Get what can be billed for a patient', replies.billable),
  money('GET', '/income', 'List money received', z.array(replies.income), { details: "An insurer's share counts on the day it arrives." }),

  claim('GET', '/insurers', 'List insurers', z.array(replies.insurer)),
  claim('POST', '/insurers', 'Add an insurer', replies.insurer, { body: claims.insurerInput }),
  claim('PATCH', '/insurers/{id}', 'Change an insurer', replies.insurer, { body: claims.insurerInput }),
  claim('PUT', '/patients/{id}/insurance', "Set a patient's insurance", replies.patient, { body: claims.policyInput }),
  claim('DELETE', '/patients/{id}/insurance', "Remove a patient's insurance", replies.patient),
  claim('GET', '/claims', 'List claims', z.array(replies.claim)),
  claim('POST', '/claims', 'Request approval before the bill', replies.claimDetails, { body: claims.claimInput }),
  claim('GET', '/claims/{id}', 'Get a claim and its history', replies.claimDetails),
  claim('PATCH', '/claims/{id}', 'Move a claim to another stage', replies.claimDetails, {
    body: claims.claimChange,
    details: 'MARKED_PAID is for when the insurer says it has paid but the money has not arrived. The claim stays open.',
  }),
  claim('POST', '/claims/{id}/follow-ups', 'Record an email or call to the insurer', replies.claimDetails, { body: claims.followUpInput }),
  claim('POST', '/claims/{id}/payments', 'Record money received', replies.claimDetails, { body: claims.paymentInput, details: 'Settles the claim once nothing is due.' }),
  claim('POST', '/claims/{id}/close', 'Close a claim without the full amount', replies.claimDetails, { body: claims.closeInput }),
  claim('DELETE', '/claim-payments/{id}', 'Remove a payment entered by mistake', replies.claimDetails),

  system('GET', '/health', 'Check that the app and database work', z.strictObject({ ok: z.literal(true) }), { isPublic: true }),
];
