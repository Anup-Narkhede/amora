import { loadCareRecord, pendingChargeStore, therapyStore } from '../ipd/store';
import type { CareRecord } from '../ipd/types';
import { CARE_STATUS, isPendingSettlement } from '../patients/logic';
import { patientStore } from '../patients/store';
import type { Patient } from '../patients/types';
import { buildInvoice, therapyOptions, type InvoiceInput } from './logic';
import { invoiceStore } from './store';
import type { Invoice, TherapyOption } from './types';

export async function loadBillableCare(patient: Patient): Promise<{ care: CareRecord; options: TherapyOption[] }> {
  const care = await loadCareRecord(patient);
  return { care, options: therapyOptions(patient, care, await pendingChargeStore(patient).list()) };
}

/**
 * Saves the invoice, marks the therapies on it as billed, and settles the patient's discharge bill
 * if one was due.
 */
export async function createInvoice(
  input: Omit<InvoiceInput, 'patient'> & { patient?: Patient }
): Promise<{ invoice: Invoice; settled: boolean }> {
  const invoice = await invoiceStore.create((existing) => buildInvoice(input, existing));
  const { patient } = input;
  if (!patient) return { invoice, settled: false };

  const billed = new Set(invoice.items?.map((item) => item.description));
  await therapyStore(patient).updateAll((therapies) =>
    therapies.map((therapy) =>
      !therapy.invoiceNo && billed.has(therapy.procedure.trim())
        ? { ...therapy, invoiceNo: invoice.invoiceNo }
        : therapy
    )
  );
  await pendingChargeStore(patient).updateAll(() => []);

  const settled = isPendingSettlement(patient.careStatus);
  if (settled) await patientStore.update(patient.id, { careStatus: CARE_STATUS.settled });
  return { invoice, settled };
}
