'use client';

import { useQueryClient } from '@tanstack/react-query';
import { HeartPulse } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { SelectField, TextField } from '@/components/app/fields';
import { ThemeToggle } from '@/components/app/theme-toggle';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { hospitalStore, knownHospitals, lastHospital } from '@/features/hospitals/store';
import type { HospitalProfile } from '@/features/hospitals/types';
import { useHospitals } from '@/features/hospitals/useHospitals';
import { sessionStore } from '@/features/session/store';
import { markActive } from '@/features/session/useIdleSignOut';
import { isValidPinFormat } from '@/features/staff/logic';
import { errorMessage } from '@/lib/errors';
import { useQuery } from '@/lib/hooks';

const noUpdates = () => () => {};

export default function LoginPage() {
  const { hospitals, loading, error } = useHospitals();
  const [addingDevice, setAddingDevice] = useState(false);
  const needsCode = addingDevice || (!loading && !error && hospitals.length === 0);
  return (
    <div className="relative grid min-h-dvh place-items-center bg-accent/40 p-4">
      <div className="absolute top-3 right-3"><ThemeToggle /></div>
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
            <HeartPulse aria-hidden className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{needsCode ? 'Set up this device' : 'Sign in'}</h1>
            <p className="text-sm text-muted-foreground">Hospital Management System</p>
          </div>
        </div>
        <Card>
          <CardContent>
            {needsCode ? (
              <HospitalCodeForm onFound={() => setAddingDevice(false)} onCancel={hospitals.length > 0 ? () => setAddingDevice(false) : undefined} />
            ) : (
              <SignInForm hospitals={hospitals} loadError={error} />
            )}
          </CardContent>
        </Card>
        {!needsCode && (
          <Button variant="link" className="text-muted-foreground" onClick={() => setAddingDevice(true)}>Use another hospital</Button>
        )}
      </div>
    </div>
  );
}

function FormAlert({ children }: { children: ReactNode }) {
  return <Alert variant="destructive" role="alert"><AlertDescription>{children}</AlertDescription></Alert>;
}

/** Shown once on each new device, so hospitals and staff names aren't listed to strangers. */
function HospitalCodeForm({ onFound, onCancel }: { onFound: () => void; onCancel?: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const find = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const [hospital] = await hospitalStore.find(code);
      if (hospital) {
        knownHospitals.add(hospital);
        lastHospital.set(hospital.id);
        onFound();
        return;
      }
      setError('No hospital has that code. Check it and try again.');
    } catch (cause) {
      setError(errorMessage(cause));
    }
    setPending(false);
  };

  return (
    <form onSubmit={find} className="flex flex-col gap-4">
      {error && <FormAlert>{error}</FormAlert>}
      <TextField
        label="Hospital code"
        required
        autoComplete="off"
        autoCapitalize="characters"
        maxLength={12}
        hint="Ask an administrator. It's under Settings, and you only need it once on each device."
        value={code}
        onChange={setCode}
      />
      <Button type="submit" size="lg" className="h-10" disabled={pending}>{pending && <Spinner />}Continue</Button>
      {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Back to sign in</Button>}
    </form>
  );
}

function SignInForm({ hospitals, loadError }: { hospitals: HospitalProfile[]; loadError: string }) {
  const router = useRouter();
  const client = useQueryClient();
  const remembered = useSyncExternalStore(noUpdates, lastHospital.get, () => null);
  const [chosenHospital, setChosenHospital] = useState<string | null>(null);
  const [chosenStaff, setChosenStaff] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const hospital = hospitals.find((item) => item.id === (chosenHospital ?? remembered)) ?? hospitals[0];
  const hospitalId = hospital?.id ?? '';
  const { data: staff, error: staffError } = useQuery(
    hospitalId ? [hospitalId, 'logins'] : null,
    () => hospitalStore.listLogins(hospitalId),
    []
  );
  const staffId = (staff.find((item) => item.id === chosenStaff) ?? staff[0])?.id ?? '';
  const isNewHospital = staff.length === 1 && staff[0].isSetupAdmin;
  const problem = error || loadError || staffError;

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidPinFormat(pin)) {
      setError('Enter your PIN, using digits only.');
      return;
    }
    setError('');
    setPending(true);
    try {
      await sessionStore.signIn({ hospitalId, staffId, pin });
      lastHospital.set(hospitalId);
      markActive();
      client.clear();
      router.push('/');
    } catch (cause) {
      setError(errorMessage(cause));
      setPin('');
      setPending(false);
    }
  };

  return (
    <form onSubmit={signIn} className="flex flex-col gap-4">
      {problem && <FormAlert>{problem}</FormAlert>}
      {isNewHospital && (
        <Alert>
          <AlertDescription>This hospital has no staff yet. Sign in as the administrator to add them.</AlertDescription>
        </Alert>
      )}
      <SelectField
        label="Hospital"
        value={hospitalId}
        onChange={(id) => {
          setChosenHospital(id);
          setError('');
          setPin('');
        }}
        options={hospitals.map(({ id, name, city }) => ({ value: id, label: city ? `${name} (${city})` : name }))}
      />
      <SelectField
        label="Staff member"
        value={staffId}
        onChange={setChosenStaff}
        options={staff.map(({ id, label }) => ({ value: id, label }))}
      />
      <TextField
        label="PIN"
        type="password"
        inputMode="numeric"
        autoComplete="current-password"
        maxLength={10}
        required
        value={pin}
        onChange={setPin}
      />
      <Button type="submit" size="lg" className="h-10" disabled={!staffId || pending}>
        {pending && <Spinner />}
        Sign in
      </Button>
    </form>
  );
}
