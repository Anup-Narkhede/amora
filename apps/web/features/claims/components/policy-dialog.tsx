'use client';

import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import type { Patient } from '@/features/patients/types';
import { useAction, useForm } from '@/lib/hooks';
import { insurerStore, policyStore } from '../store';
import type { Insurer } from '../types';

const NEW = 'new';

export function PolicyDialog({ patient, insurers, onClose }: { patient: Patient; insurers: Insurer[]; onClose: () => void }) {
  const { save } = useAction();
  const { insurance } = patient;
  const { values, bind } = useForm({
    insurerId: insurance?.insurerId ?? insurers[0]?.id ?? NEW,
    newName: '',
    newEmail: '',
    policyNo: insurance?.policyNo ?? '',
    memberId: insurance?.memberId ?? '',
    validUntil: insurance?.validUntil ?? '',
  });
  const isNew = values.insurerId === NEW;

  const submit = async () => {
    const insurerId = isNew
      ? (await insurerStore.create({ name: values.newName, email: values.newEmail, phone: '', followUpDays: 7 })).id
      : values.insurerId;
    return policyStore.save(patient.id, { insurerId, policyNo: values.policyNo, memberId: values.memberId, validUntil: values.validUntil });
  };

  return (
    <FormDialog
      title={`Insurance for ${patient.fullName}`}
      submitLabel="Save insurance"
      onClose={onClose}
      onSubmit={() => save(submit, 'Insurance saved.')}
    >
      <SelectField
        label="Insurer or TPA"
        required
        options={[...insurers.map(({ id, name }) => ({ value: id, label: name })), { value: NEW, label: 'Add a new insurer' }]}
        {...bind('insurerId')}
      />
      {isNew && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Insurer name" required placeholder="e.g. Star Health" {...bind('newName')} />
          <TextField label="Claims email" type="email" {...bind('newEmail')} />
        </div>
      )}
      <TextField label="Policy number" required autoComplete="off" {...bind('policyNo')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Member or card number" autoComplete="off" {...bind('memberId')} />
        <TextField label="Valid until" type="date" {...bind('validUntil')} />
      </div>
    </FormDialog>
  );
}
