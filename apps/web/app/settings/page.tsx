'use client';

import { TextAreaField, TextField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { LicenseSection } from '@/features/license/components/license-section';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import type { Facility, HospitalSettings } from '@/features/settings/logic';
import { settingsStore } from '@/features/settings/store';
import { useAction, useForm, useQuery } from '@/lib/hooks';

export default function SettingsPage() {
  const session = useSession();
  const canEdit = isPhysicianOrAdmin(session?.user);
  const { data: settings, error } = useQuery<Facility | null>(
    session && [session.hospitalId, 'settings'],
    settingsStore.get,
    null
  );
  if (!session || (!settings && !error)) return <PageLoading />;
  return (
    <Page narrow>
      <PageHeader title="Settings" description="Hospital details, shown in the app and on printed documents" />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {settings && (
        <>
          {canEdit && (
            <Section title="Hospital code" description="Staff type this once on each new device, before they can sign in. Share it only with them." padded>
              <p className="font-mono text-2xl font-semibold tracking-widest">{settings.code}</p>
            </Section>
          )}
          <SettingsForm initial={settings} canEdit={canEdit} />
          {canEdit && session.license.isRequired && <LicenseSection license={session.license} hospitalId={session.hospitalId} />}
        </>
      )}
    </Page>
  );
}

function SettingsForm({ initial, canEdit }: { initial: HospitalSettings; canEdit: boolean }) {
  const { run, pending } = useAction();
  const { values, bind } = useForm(initial);
  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        void run(() => settingsStore.save(values), 'Settings saved.');
      }}
    >
      {!canEdit && <p className="text-sm text-muted-foreground">Only doctors and administrators can change these.</p>}
      <fieldset disabled={!canEdit} className="contents">
        <Section title="Hospital" padded>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Hospital name" required className="sm:col-span-2" {...bind('hospitalName')} />
            <TextField label="Tagline" className="sm:col-span-2" {...bind('tagline')} />
            <TextField label="Senior doctor" {...bind('primaryPhysician')} />
            <TextField label="Registration number" {...bind('registrationNo')} />
            <TextField label="GSTIN" {...bind('gstin')} />
          </div>
        </Section>
        <Section title="Contact" padded>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Phone" type="tel" required {...bind('phone')} />
            <TextField label="Email" type="email" {...bind('email')} />
            <TextAreaField label="Address" required rows={3} className="sm:col-span-2" {...bind('address')} />
          </div>
        </Section>
      </fieldset>
      {canEdit && <Button type="submit" className="self-end" disabled={pending}>{pending && <Spinner />}Save settings</Button>}
    </form>
  );
}
