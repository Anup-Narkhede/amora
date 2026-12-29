import { describe, expect, it } from 'vitest';
import { addDays, todayLocal } from '@/lib/dates';
import { demoHospital } from './client';

const TODAY = todayLocal();
const LATER = addDays(TODAY, 7);

/** A hospital where Ekta is insured. */
async function insured() {
  const setup = await demoHospital();
  const { client } = setup;
  const { data: insurer } = await client.post('insurers', { name: 'Star Health', email: 'claims@star.example', phone: '', followUpDays: 5 });
  const ekta = await setup.patientId('Ekta Tyagi');
  await client.call('PUT', `patients/${ekta}/insurance`, { insurerId: insurer.id, policyNo: 'POL-9', memberId: '', validUntil: '2027-01-31' });
  const bill = (insuranceAmount: number, amount = 1000) =>
    client.post('invoices', { patientId: ekta, patientName: '', items: [{ description: 'Nasya', amount }], insuranceAmount, paymentMode: 'Cash' });
  const change = (overrides: object) => ({ status: 'SENT', insurerRef: '', approvedAmount: null, nextFollowUp: LATER, note: '', ...overrides });
  const pay = (amount: number, overrides: object = {}) => ({ amount, tds: 0, reference: 'UTR-1', date: TODAY, ...overrides });
  return { ...setup, insurer, ekta, bill, change, pay };
}

describe('insurance on a patient', () => {
  it('is saved, shown and removed', async () => {
    const { client, ekta } = await insured();
    expect((await client.get(`patients/${ekta}`)).data.insurance).toEqual({ insurerId: expect.any(String), insurerName: 'Star Health', policyNo: 'POL-9', memberId: '', validUntil: '2027-01-31' });
    expect((await client.call('DELETE', `patients/${ekta}/insurance`)).data.insurance).toBeUndefined();
  });
  it("can't use another hospital's insurer", async () => {
    const first = await insured();
    const second = await demoHospital();
    const patient = await second.patientId('Ekta Tyagi');
    const input = { insurerId: first.insurer.id, policyNo: 'X', memberId: '', validUntil: '' };
    expect((await second.client.call('PUT', `patients/${patient}/insurance`, input)).status).toBe(404);
  });
});

describe('a claim', () => {
  it('starts from a bill, and only the patient’s part counts as income', async () => {
    const { client, bill } = await insured();
    const before = (await client.get('income')).data.length;
    const { data } = await bill(800);
    expect(data.invoice).toMatchObject({ insuranceAmount: 800, insuranceDue: 800, insuranceReceived: 0 });
    const { data: claims } = await client.get('claims');
    expect(claims).toMatchObject([{ status: 'READY', claimedAmount: 800, invoiceNo: data.invoice.invoiceNo, policyNo: 'POL-9', nextFollowUp: TODAY }]);
    const { data: income } = await client.get('income');
    expect(income).toHaveLength(before + 1);
    expect(income[0]).toMatchObject({ amount: 200, isInvoice: true });
  });

  it('keeps one claim from approval to bill', async () => {
    const { client, ekta, bill, change } = await insured();
    const { data: claim } = await client.post('claims', { patientId: ekta, estimate: 700, insurerRef: 'S-1' });
    expect(claim).toMatchObject({ status: 'APPROVAL_REQUESTED', nextFollowUp: addDays(TODAY, 5) });
    expect((await client.post('claims', { patientId: ekta, estimate: 1, insurerRef: '' })).data.error).toContain('already has an open claim');
    expect((await client.post(`claims/${claim.id}/payments`, { amount: 1, tds: 0, reference: 'x', date: TODAY })).data.error).toContain('Add the bill');
    await client.call('PATCH', `claims/${claim.id}`, change({ status: 'APPROVED', approvedAmount: 600, insurerRef: 'S-1' }));
    await bill(900);
    const { data } = await client.get(`claims/${claim.id}`);
    // The approval was for the estimate, so it no longer limits what is due.
    expect(data).toMatchObject({ status: 'READY', claimedAmount: 900, approvedAmount: null, insurerRef: 'S-1' });
    expect(data.events[0].note).toContain('₹600 had been approved');
    expect((await client.get('claims')).data).toHaveLength(1);
  });

  it('is chased until the money arrives, even when the insurer says it was paid', async () => {
    const { client, bill, change, pay } = await insured();
    const { data: made } = await bill(800);
    const path = `claims/${made.invoice.claimId}`;
    expect((await client.post(`${path}/follow-ups`, { kind: 'EMAIL', note: 'Bill sent', nextFollowUp: LATER })).data).toMatchObject({ status: 'SENT', sentOn: TODAY, followUps: 1, nextFollowUp: LATER });
    expect((await client.post(`${path}/follow-ups`, { kind: 'EMAIL', note: '', nextFollowUp: TODAY })).data.error).toContain('later date');
    await client.call('PATCH', path, change({ status: 'MARKED_PAID' }));
    // Their word alone changes nothing: it is still due, and still not income.
    expect((await client.get('invoices')).data[0].insuranceDue).toBe(800);
    expect((await client.post(`${path}/payments`, pay(900))).data.error).toContain('more than');
    expect((await client.post(`${path}/payments`, pay(300))).data).toMatchObject({ status: 'MARKED_PAID', followUps: 1 });
    const { data: settled } = await client.post(`${path}/payments`, pay(450, { tds: 50 }));
    expect(settled).toMatchObject({ status: 'SETTLED', closedOn: TODAY });
    expect(settled.nextFollowUp).toBeUndefined();
    expect((await client.get('invoices')).data[0]).toMatchObject({ insuranceDue: 0, insuranceReceived: 750 });
    const fromInsurer = (await client.get('income')).data.filter((entry: any) => entry.paymentMode === 'Insurance');
    expect(fromInsurer.map((entry: any) => entry.amount).sort()).toEqual([300, 450]);
  });

  it('can undo a mistaken payment, which opens it again', async () => {
    const { client, bill, pay } = await insured();
    const { data: made } = await bill(800);
    const { data: settled } = await client.post(`claims/${made.invoice.claimId}/payments`, pay(800));
    const { data } = await client.call('DELETE', `claim-payments/${settled.payments[0].id}`);
    expect(data).toMatchObject({ status: 'SENT', payments: [], nextFollowUp: addDays(TODAY, 5) });
  });

  it('can be closed short, or rejected with a reason', async () => {
    const { client, bill, change, pay } = await insured();
    const first = `claims/${(await bill(800)).data.invoice.claimId}`;
    expect((await client.post(`${first}/close`, { reason: 'x' })).data.error).toContain('mark the claim as rejected');
    await client.post(`${first}/payments`, pay(700));
    expect((await client.call('PATCH', first, change({ status: 'REJECTED', note: 'x' }))).data.error).toContain('Close it instead');
    expect((await client.post(`${first}/close`, { reason: 'Room rent limit' })).data).toMatchObject({ status: 'SETTLED', writtenOff: 100 });
    const second = `claims/${(await bill(500)).data.invoice.claimId}`;
    expect((await client.call('PATCH', second, change({ status: 'REJECTED' }))).data.error).toContain('Say why');
    expect((await client.call('PATCH', second, change({ status: 'REJECTED', note: 'Not covered' }))).data).toMatchObject({ status: 'REJECTED' });
    expect((await client.call('PATCH', second, change({ note: 'Appeal' }))).data).toMatchObject({ status: 'SENT' });
  });

  it('records the same payment only once when two people try to', async () => {
    const { client, bill, pay } = await insured();
    const path = `claims/${(await bill(800)).data.invoice.claimId}/payments`;
    const replies = await Promise.all([client.post(path, pay(800)), client.post(path, pay(800))]);
    expect(replies.map((reply) => reply.status).sort()).toEqual([200, 400]);
  });

  it('needs insurance, and stays inside the hospital', async () => {
    const { client, patientId, bill } = await insured();
    const santosh = await patientId('Santosh Raskar');
    const input = { patientId: santosh, patientName: '', items: [{ description: 'x', amount: 100 }], insuranceAmount: 50, paymentMode: 'Cash' };
    expect((await client.post('invoices', input)).data.error).toContain("Add the patient's insurance");
    expect((await client.get('invoices')).data).toHaveLength(2); // nothing half-saved
    const { data: made } = await bill(800);
    const other = await demoHospital();
    expect((await other.client.get(`claims/${made.invoice.claimId}`)).status).toBe(404);
    expect((await other.client.post(`claims/${made.invoice.claimId}/close`, { reason: 'x' })).status).toBe(404);
  });
});
