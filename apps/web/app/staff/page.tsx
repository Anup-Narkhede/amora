'use client';

import { LockKeyhole, Trash2, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { ConfirmDialog } from '@/components/app/confirm-dialog';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { staffStore } from '@/features/staff/store';
import type { Staff } from '@/features/staff/types';
import { useAction, useCollection, useForm } from '@/lib/hooks';

const ROLES = ['Doctor / Physician', 'Therapist', 'Nursing Staff', 'Pharmacy Staff', 'Administration'];

export default function StaffPage() {
  const session = useSession('staff');
  const { data: staff, loading, error } = useCollection(session?.hospitalId ?? null, staffStore);
  const { run } = useAction();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Staff | null>(null);
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'staff', 'edit');

  return (
    <Page>
      <PageHeader title="Staff" description="Doctors, therapists, nurses and administrators">
        <Button asChild variant="outline"><Link href="/staff-access"><LockKeyhole /> Access and PINs</Link></Button>
        {canEdit && <Button onClick={() => setAdding(true)}><UserPlus /> Add staff</Button>}
      </PageHeader>
      <Section title={`All staff (${staff.length})`}>
        <DataTable
          label="Staff"
          rows={staff}
          rowKey={(member) => member.id}
          loading={loading}
          error={error}
          empty="No staff yet."
          columns={[
            {
              header: 'Name',
              primary: true,
              cell: (member) => (
                <div>
                  {member.staffName}
                  <div className="text-xs font-normal text-muted-foreground">{member.credentials}</div>
                </div>
              ),
            },
            { header: 'Role', cell: (member) => member.roleType },
            { header: 'Department', cell: (member) => <span className="max-md:text-right">{member.department}</span> },
            { header: 'Phone', cell: (member) => <span className="whitespace-nowrap tabular-nums">{member.phone || 'Not given'}</span> },
            {
              header: 'Actions',
              actions: true,
              cell: (member) =>
                canEdit && (
                  <Button variant="ghost" size="icon-sm" aria-label={`Remove ${member.staffName}`} onClick={() => setRemoving(member)}><Trash2 /></Button>
                ),
            },
          ]}
        />
      </Section>
      {adding && <AddStaffDialog onClose={() => setAdding(false)} />}
      {removing && (
        <ConfirmDialog
          destructive
          title={`Remove ${removing.staffName}?`}
          description="They won't be able to sign in any more. Records they made are kept."
          confirmLabel="Remove staff member"
          onClose={() => setRemoving(null)}
          onConfirm={() => void run(() => staffStore.remove(removing.id), `${removing.staffName} removed.`)}
        />
      )}
    </Page>
  );
}

function AddStaffDialog({ onClose }: { onClose: () => void }) {
  const { save } = useAction();
  const { values, bind } = useForm({ staffName: '', roleType: ROLES[0], credentials: '', department: '', phone: '', pin: '' });
  return (
    <FormDialog
      title="Add staff"
      submitLabel="Add staff"
      onClose={onClose}
      onSubmit={() => save(() => staffStore.create(values), (member) => `${member.staffName} added.`)}
    >
      <TextField label="Full name" required autoComplete="off" {...bind('staffName')} />
      <SelectField label="Role" options={ROLES} {...bind('roleType')} />
      <TextField label="Qualification or registration number" required placeholder="e.g. BAMS, Reg No: MAH-AYUSH-101" {...bind('credentials')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Department" {...bind('department')} />
        <TextField label="Phone" type="tel" autoComplete="off" {...bind('phone')} />
      </div>
      <TextField label="First PIN" required inputMode="numeric" maxLength={10} autoComplete="off" hint="6 to 10 digits. Tell it to them privately. They must change it when they sign in." {...bind('pin')} />
    </FormDialog>
  );
}
