import { z } from 'zod';
import type { BillableCare, IncomeEntry, Invoice } from '@/features/billing/types';
import type { Claim, ClaimDetails, Insurer } from '@/features/claims/types';
import type { Appointment, Clash } from '@/features/appointments/logic';
import type { HospitalProfile } from '@/features/hospitals/types';
import type { InventoryItem } from '@/features/inventory/logic';
import type { DietPlan, PatientDiet } from '@/features/diet-plans/logic';
import type { Dish, MealTime } from '@/features/menus/logic';
import type { CareRecord, Diet, DuplicateMeal, MealOrder, SoapNote, Therapy, Vitals } from '@/features/ipd/types';
import type { PanchakarmaSession } from '@/features/panchakarma/logic';
import type { Consultation, Patient } from '@/features/patients/types';
import type { Prescription } from '@/features/prescriptions/logic';
import type { Room } from '@/features/rooms/types';
import type { ScheduledTherapy } from '@/features/schedule/logic';
import type { AuditPage } from '@/features/audit/types';
import type { License } from '@/features/license/logic';
import type { Session } from '@/features/session/types';
import type { Facility } from '@/features/settings/logic';
import type { Staff, StaffLogin } from '@/features/staff/types';
import type { TherapyRoom } from '@/features/therapy-rooms/logic';
import { GIVEN_IN, type Treatment } from '@/features/treatments/logic';

/** Names for schemas, so the documentation can refer to them instead of repeating them. */
export const names = z.registry<{ id: string; description?: string }>();

/**
 * Describes a reply. It must match its TypeScript type, or the code doesn't compile. Objects are
 * strict: the API tests fail if a reply has a field that isn't described here.
 */
const reply =
  <T>() =>
  <Shape extends z.ZodRawShape>(
    id: string,
    description: string,
    shape: z.output<z.ZodObject<Shape>> extends T ? Shape : never
  ) => {
    const schema = z.strictObject(shape as Shape);
    names.add(schema, { id, description });
    return schema;
  };

const text = z.string();
const money = z.number().describe('Rupees');
const date = z.iso.date().describe('YYYY-MM-DD');
const displayDate = text.describe('For showing, such as "Dec 29, 2026"');

const clash = reply<Clash>()('Clash', 'A booking that needs the same room, person or patient at the same time', {
  kind: z.enum(['ROOM', 'STAFF', 'PATIENT']), appointmentId: text, what: text.describe('The room or person booked twice'),
  patientName: text, startTime: text, endTime: text,
});
const duplicateMeal = reply<DuplicateMeal>()('DuplicateMeal', 'A patient who already has this meal on that day', {
  patientId: text, patientName: text, meal: text, directives: text,
});
export const errorReply = z.strictObject({
  error: text.describe('What went wrong, worded for the user'),
  clashes: z.array(clash).optional().describe('With status 409, when a booking overlaps others'),
  duplicates: z.array(duplicateMeal).optional().describe('With status 409, when patients already have the meal'),
});
names.add(errorReply, { id: 'Error' });

const permissions = z.record(text, z.strictObject({ view: z.boolean(), edit: z.boolean() })).describe('What the person may view and change, by area');

export const session = reply<Session>()('Session', 'Who is signed in', {
  hospitalId: text,
  user: z.strictObject({ id: text, staffName: text, roleType: text, credentials: text, permissions }),
  license: z.strictObject({ isRequired: z.boolean(), isValid: z.boolean(), statusMessage: text }),
  mustChangePin: z.boolean().describe('True until they replace a PIN someone else chose. Until then, only that is allowed.'),
});

export const hospital = reply<HospitalProfile>()('Hospital', 'A hospital to sign in to', { id: text, name: text, city: text });

export const staffLogin = reply<StaffLogin>()('StaffLogin', 'A person who can sign in', { id: text, label: text, isSetupAdmin: z.boolean() });

export const facility = reply<Facility>()('Settings', "The hospital's details, as printed on documents", {
  hospitalName: text, city: text, code: text.describe('Typed on a new device before signing in there'), tagline: text, address: text, phone: text, email: text, registrationNo: text, gstin: text,
  primaryPhysician: text, logoBase64: text.optional(),
});

export const staff = reply<Staff>()('Staff', 'A member of staff. Their PIN is never sent.', {
  id: text, staffName: text, roleType: text, credentials: text, department: text, phone: text, status: text, permissions,
  isSetupAdmin: z.boolean(), isLocked: z.boolean().describe('Locked for a while after too many wrong PINs'),
});

const policy = z.strictObject({
  insurerId: text, insurerName: text, policyNo: text, memberId: text, validUntil: date.optional(),
});
names.add(policy, { id: 'Policy', description: "A patient's insurance" });

export const patient = reply<Patient>()('Patient', 'A registered patient', {
  id: text,
  uhid: text.describe('Unique within the hospital, such as UHID-2026-0001'),
  fullName: text,
  gender: text,
  phone: text,
  email: text.optional(),
  dob: date.optional(),
  age: z.number().optional(),
  careStatus: text.describe('Such as "OPD Outpatient" or "IPD Hospitalized (Room 101 (Suite))"'),
  admissionDate: displayDate.optional(),
  dischargedAt: displayDate.optional(),
  insurance: policy.optional(),
});

export const consultation = reply<Consultation>()('Consultation', "A doctor's consultation note", {
  id: text, date: displayDate, time: text, bp: text, temperature: text, pulse: text, weight: text, respRate: text,
  complaints: text, historyOfPresentIllness: text, naadiPariksha: text, prakriti: text, agni: text, diagnosis: text,
  pathyaFollow: text, attendingPhysician: text,
  prescriptions: z.array(
    z.strictObject({ id: text, medicineName: text, dosage: text, timing: text, durationDays: text, anupana: text })
  ),
});

export const vitals = reply<Vitals>()('Vitals', 'BP and other readings. A blank one says "Not measured".', {
  id: text, date: displayDate, bp: text, temp: text, pulse: text, spo2: text, weight: text, respRate: text, nurse: text,
});
const dietFields = {
  id: text, date: displayDate, meal: text, directives: text.describe('The dish, or what was typed'),
  details: text.describe("The dish's tags and allergens"), note: text, status: text,
  servedOn: date, price: money.describe("Rupees. Zero when it's included in the stay"), gstRate: z.number(), sacCode: text, isBilled: z.boolean(),
};
export const diet = reply<Diet>()('Meal', 'A meal ordered from the kitchen', dietFields);
export const mealOrder = reply<MealOrder>()('MealOrder', 'A meal with the patient it is for', {
  ...dietFields, patientId: text, patientName: text, roomInfo: text,
});
export const mealTime = reply<MealTime>()('MealTime', 'When a meal is served', { id: text, name: text });
export const dish = reply<Dish>()('Dish', 'A dish on the menu', {
  id: text, name: text, mealTimeIds: z.array(text).describe('Empty when it suits any'), tags: text, allergens: text, isAvailable: z.boolean(),
  isCharged: z.boolean().describe('Charged separately, instead of included in the stay'), price: money, gstRate: z.number(), sacCode: text,
});
const planMeals = z.array(
  z.strictObject({
    day: z.number(), mealTimeId: text, meal: text, dishId: text.describe('Empty when it was typed'), directives: text.describe('The dish, or what was typed'),
  })
);
export const dietPlan = reply<DietPlan>()('DietPlan', 'Meals for several days, saved to prescribe again', {
  id: text, name: text, days: z.number(), advice: text, meals: planMeals,
});
export const patientDiet = reply<PatientDiet>()('PatientDiet', 'A diet plan prescribed for one patient', {
  id: text, patientId: text, name: text, days: z.number(), advice: text, meals: planMeals, doctorName: text, startDate: date, endDate: date,
  isForKitchen: z.boolean().describe('Its meals are ordered from the kitchen'), stoppedOn: date.optional(),
});
export const therapy = reply<Therapy>()('Therapy', 'A therapy given during a stay', {
  id: text, date: displayDate, procedure: text, therapist: text, price: text.describe('Rupees, as text'),
  gstRate: z.number().describe('GST percentage'), sacCode: text, status: text, isBilled: z.boolean(),
});
export const soapNote = reply<SoapNote>()('RoundNote', "A doctor's round note", { id: text, date: displayDate, note: text, physician: text });
export const care = reply<CareRecord>()('CareRecord', 'Everything recorded during inpatient care', {
  vitals: z.array(vitals), diets: z.array(diet), therapies: z.array(therapy), soapNotes: z.array(soapNote),
});

export const room = reply<Room>()('Room', 'A room and who is in it', {
  id: text, roomNumber: text, roomType: text, category: text, dailyRate: money, status: z.enum(['AVAILABLE', 'OCCUPIED']),
  patientName: text, bedCapacity: z.number(), occupiedBeds: z.number(),
  occupants: z.array(z.strictObject({ patientName: text, uhid: text, gender: text.optional() })),
  currentOccupantGender: text,
});
export const admission = z.strictObject({ patient, room });

export const treatment = reply<Treatment>()('Treatment', 'A service on the price list', {
  id: text, treatmentName: text, category: text, price: text.describe('Rupees, as text'), duration: text, description: text.optional(),
  gstRate: z.number().describe('GST percentage'), sacCode: text,
  givenIn: z.enum(GIVEN_IN).describe('Where it can be given'),
});
export const therapyRoom = reply<TherapyRoom>()('TherapyRoom', 'A room for giving therapy, separate from the rooms patients stay in', {
  id: text, name: text, capacity: z.number().describe('Patients who can be treated at once'),
});
export const inventoryItem = reply<InventoryItem>()('InventoryItem', 'A medicine in stock', {
  id: text, name: text, category: text, stockQuantity: z.number(), unit: text, unitPrice: money, reorderLevel: z.number(),
  batchNumber: text, expiryDate: date,
});
export const appointment = reply<Appointment>()('Appointment', 'A booking', {
  id: text, patientId: text.optional().describe('Missing for a walk-in'), patientName: text, uhid: text, appointmentType: text, treatmentId: text.optional(), date,
  startTime: text.describe('24-hour, like 09:30. Empty when an old time could not be read'), endTime: text,
  timeSlot: text.describe('What an old booking had as its time'), staffId: text.optional(), therapistOrDoctor: text,
  place: z.enum(['NONE', 'THERAPY_ROOM', 'PATIENT_ROOM']), therapyRoomId: text.optional(), placeName: text,
  overlapAcceptedBy: text.describe('Who booked it although it overlaps'), status: z.enum(['SCHEDULED', 'COMPLETED', 'CANCELLED']), notes: text,
  problems: z.array(text).describe('What needs fixing before it can go ahead'),
});
export const prescription = reply<Prescription>()('Prescription', 'Medicines issued to a patient', {
  id: text, patientId: text, patientName: text,
  patient: z.strictObject({ id: text, name: text, age: z.number().optional(), gender: text.optional(), uhid: text.optional() }).optional(),
  doctorName: text, diagnosis: text, instructions: text, createdAt: z.iso.datetime(),
  medications: z.array(
    z.strictObject({ id: text, medicineName: text, dosageForm: text, dosage: text, timing: text, durationDays: z.number() })
  ),
});
export const protocol = reply<PanchakarmaSession>()('TherapyCourse', 'A Panchakarma course over several days', {
  id: text, patientId: text, patientName: text, therapyName: text, stage: text, therapistName: text, startDate: date,
  totalDays: z.number(), completedDays: z.number(), status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED']), notes: text,
});
export const scheduledTherapy = reply<ScheduledTherapy>()('ScheduledTherapy', "A course or therapy on the therapist's schedule", {
  uniqueKey: text, patientId: text, patientName: text, patientGender: text, uhid: text, roomInfo: text, therapyName: text,
  notes: text.optional(),
  dailyBreakdown: z.array(
    z.strictObject({ dayNum: z.number(), dateStr: date, dateFormatted: text, statusTag: z.enum(['PAST', 'TODAY', 'FUTURE']) })
  ),
});

const pricedItem = z.strictObject({
  description: text, amount: money.describe('Rupees, before discount and GST'), taxable: money.describe('Rupees, after discount and before GST'),
  gstRate: z.number(), tax: money, sacCode: text,
});
export const invoice = reply<Invoice>()('Invoice', 'A bill', {
  id: text, invoiceNo: text, patientId: text.optional(), patientName: text, uhid: text.optional(), serviceName: text,
  items: z.array(pricedItem), discount: money, taxAmount: money.describe('GST in rupees, included in the amount'),
  amount: money.describe('Rupees to pay'),
  insuranceAmount: money.describe('Rupees claimed from an insurer. The patient paid the rest.'),
  insuranceReceived: money.describe('Rupees received from the insurer so far'),
  insuranceDue: money.describe('Rupees still expected from the insurer'),
  claimId: text.optional(), status: text, paymentMode: text, date,
});
export const newInvoice = z.strictObject({
  invoice,
  settled: z.boolean().describe("Whether this settled the patient's discharge bill"),
});
export const billable = reply<BillableCare>()('BillableCare', 'What can be billed for a patient', {
  care,
  options: z.array(
    z.strictObject({
      id: text, name: text, rate: money, source: z.enum(['CATALOG', 'SCHEDULED_IPD', 'CHARGED_MEAL', 'DIET_LOG']), therapyId: text.optional(), mealId: text.optional(), meta: text.optional(),
      gstRate: z.number().optional(), sacCode: text.optional(),
    })
  ),
});
export const income = reply<IncomeEntry>()('Income', 'Money received on a day', {
  date, amount: money.describe('Rupees, without GST'), items: z.array(z.strictObject({ description: text, amount: money })), paymentMode: text,
  isInvoice: z.boolean().describe('False for a payment from an insurer, whose bill is a separate entry'),
});

const insurerFields = { id: text, name: text, email: text, phone: text, followUpDays: z.number().describe('Days between reminders') };
export const insurer = reply<Insurer>()('Insurer', 'An insurance company or TPA', insurerFields);
const claimFields = {
  id: text, claimNo: text, insurerRef: text.describe("The insurer's own number"), patientId: text, patientName: text, uhid: text,
  insurer, policyNo: text, invoiceNo: text.optional(),
  status: z.enum(['APPROVAL_REQUESTED', 'APPROVED', 'READY', 'SENT', 'QUERY', 'MARKED_PAID', 'SETTLED', 'REJECTED']),
  claimedAmount: money, approvedAmount: money.nullable(), writtenOff: money,
  payments: z.array(z.strictObject({ id: text, amount: money, tds: money, reference: text.describe('UTR'), date })),
  openedOn: date, sentOn: date.optional(), nextFollowUp: date.optional(), closedOn: date.optional(),
  followUps: z.number().describe('Emails and calls so far'),
};
export const claim = reply<Claim>()('Claim', 'An insurance claim', claimFields);
export const claimDetails = reply<ClaimDetails>()('ClaimDetails', 'A claim with its history, newest first', {
  ...claimFields,
  events: z.array(
    z.strictObject({ id: text, kind: z.enum(['UPDATE', 'EMAIL', 'CALL', 'PAYMENT']), note: text, staffName: text, time: text })
  ),
});

export const license = reply<License>()('License', 'Whether this hospital may make changes', {
  isRequired: z.boolean(), isValid: z.boolean(), statusMessage: text,
});

export const auditPage = reply<AuditPage>()('ActivityPage', 'Entries of the activity log, newest first', {
  entries: z.array(
    z.strictObject({
      id: text, kind: z.enum(['VIEW', 'CHANGE', 'SIGN_IN', 'SIGN_IN_FAILED', 'SIGN_OUT', 'DENIED']), summary: text, staffName: text,
      patientId: text.nullable(), patientName: text.nullable(), details: z.unknown().describe('What was sent, without PINs'), ip: text, time: text,
    })
  ),
  next: text.nullable().describe('Pass as "before" for older entries. Null at the end.'),
});

export const none = z.null();
