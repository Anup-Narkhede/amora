'use client';

import { useState } from 'react';
import { CheckboxField, SelectField, TextField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { can, isPhysicianOrAdmin } from '@/features/session/logic';
import type { Area, Permission } from '@/features/session/types';
import { useSession } from '@/features/session/useSession';
import { DEFAULT_PERMISSIONS, togglePermission } from '@/features/staff/logic';
import { staffStore } from '@/features/staff/store';
import type { Staff } from '@/features/staff/types';
import { useAction, useCollection } from '@/lib/hooks';

const AREAS: { key: Area; label: string }[] = [
  { key: 'opd', label: 'Patients and consultations' },
  { key: 'ipd', label: 'Inpatient care' },
  { key: 'treatments', label: 'Treatments and prices' },
  { key: 'rooms', label: 'Rooms' },
  { key: 'billing', label: 'Billing' },
  { key: 'reports', label: 'Reports' },
  { key: 'inventory', label: 'Inventory' },
  { key: 'kitchen', label: 'Kitchen' },
  { key: 'staff', label: 'Staff and access' },
];

export default function StaffAccessPage() {
  const session = useSession('staff');
  const { data: staff, loading, error } = useCollection(session?.hospitalId ?? null, staffStore);
  const [chosenId, setChosenId] = useState('');
  const member = staff.find((item) => item.id === chosenId) ?? staff[0];
  if (!session || loading) return <PageLoading />;
  const canEdit = can(session.user, 'staff', 'edit');

  return (
    <Page narrow>
      <PageHeader title="Staff access" description="What each person can see and change, and their sign-in PIN" />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {member && (
        <>
          <SelectField
            label="Staff member"
            value={member.id}
            onChange={setChosenId}
            options={staff.map((item) => ({ value: item.id, label: `${item.staffName} (${item.roleType})` }))}
          />
          <PermissionsForm key={`${member.id}-permissions`} member={member} canEdit={canEdit} />
          <PinForm key={`${member.id}-pin`} member={member} canEdit={canEdit} />
        </>
      )}
    </Page>
  );
}

function PermissionsForm({ member, canEdit }: { member: Staff; canEdit: boolean }) {
  const { run, pending } = useAction();
  const [draft, setDraft] = useState(member);
  const hasFullAccess = isPhysicianOrAdmin(member);
  const locked = !canEdit || hasFullAccess;
  const isAllowed = (area: Area, action: keyof Permission) =>
    hasFullAccess || ({ ...DEFAULT_PERMISSIONS[area], ...draft.permissions[area] })[action];

  return (
    <Section title="Permissions">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(
            () => staffStore.update(member.id, { permissions: { ...DEFAULT_PERMISSIONS, ...draft.permissions } }),
            `Permissions saved for ${member.staffName}.`
          );
        }}
      >
        {hasFullAccess && (
          <Alert className="m-4 w-auto"><AlertDescription>Doctors and administrators always have full access.</AlertDescription></Alert>
        )}
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-2.5 text-left font-medium">Area</th>
              <th scope="col" className="w-20 px-2 py-2.5 text-left font-medium">Can view</th>
              <th scope="col" className="w-24 px-2 py-2.5 text-left font-medium">Can change</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {AREAS.map(({ key, label }) => (
              <tr key={key}>
                <th scope="row" className="px-4 py-1 text-left font-normal">{label}</th>
                {(['view', 'edit'] as const).map((action) => (
                  <td key={action} className="px-2 py-1">
                    <CheckboxField
                      hideLabel
                      label={`${action === 'view' ? 'View' : 'Change'} ${label.toLowerCase()}`}
                      checked={isAllowed(key, action)}
                      disabled={locked}
                      onChange={() => setDraft((current) => togglePermission(current, key, action))}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!locked && (
          <div className="flex justify-end border-t p-4">
            <Button type="submit" disabled={pending}>{pending && <Spinner />}Save permissions</Button>
          </div>
        )}
      </form>
    </Section>
  );
}

function PinForm({ member, canEdit }: { member: Staff; canEdit: boolean }) {
  const { run, pending } = useAction();
  const [pin, setPin] = useState('');
  return (
    <Section title="Sign-in PIN" description="Signs them out everywhere. They must choose their own PIN next time." padded>
      {member.isLocked && (
        <Alert variant="destructive" className="mb-4">
          <AlertDescription>Locked for up to 15 minutes after too many wrong PINs. A new PIN unlocks it.</AlertDescription>
        </Alert>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (await run(() => staffStore.update(member.id, { pin }), `PIN changed for ${member.staffName}.`)) setPin('');
        }}
      >
        <TextField
          label="New PIN (6 to 10 digits)"
          className="w-48"
          inputMode="numeric"
          autoComplete="off"
          maxLength={10}
          required
          disabled={!canEdit}
          value={pin}
          onChange={setPin}
        />
        <Button type="submit" variant="outline" disabled={!canEdit || pending}>Change PIN</Button>
      </form>
    </Section>
  );
}
