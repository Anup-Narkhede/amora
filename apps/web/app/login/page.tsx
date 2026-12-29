'use client';

import { useQueryClient } from '@tanstack/react-query';
import { HeartPulse } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { SelectField, TextField } from '@/components/app/fields';
import { ThemeToggle } from '@/components/app/theme-toggle';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { hospitalStore, lastHospital } from '@/features/hospitals/store';
import { sessionStore } from '@/features/session/store';
import { isValidPinFormat } from '@/features/staff/logic';
import { errorMessage } from '@/lib/errors';
import { useQuery } from '@/lib/hooks';

const noUpdates = () => () => {};

export default function LoginPage() {
  const router = useRouter();
  const client = useQueryClient();
  const remembered = useSyncExternalStore(noUpdates, lastHospital.get, () => null);
  const [chosenHospital, setChosenHospital] = useState<string | null>(null);
  const [chosenStaff, setChosenStaff] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const { data: hospitals, error: hospitalsError } = useQuery(['hospitals'], hospitalStore.list, []);
  const hospital = hospitals.find((item) => item.id === (chosenHospital ?? remembered)) ?? hospitals[0];
  const hospitalId = hospital?.id ?? '';
  const { data: staff, error: staffError } = useQuery(
    hospitalId ? [hospitalId, 'logins'] : null,
    () => hospitalStore.listLogins(hospitalId),
    []
  );
  const staffId = (staff.find((item) => item.id === chosenStaff) ?? staff[0])?.id ?? '';
  const isNewHospital = staff.length === 1 && staff[0].isSetupAdmin;
  const problem = error || hospitalsError || staffError;

  const signIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValidPinFormat(pin)) {
      setError('The PIN is 4 to 6 digits.');
      return;
    }
    setError('');
    setPending(true);
    try {
      await sessionStore.signIn({ hospitalId, staffId, pin });
      lastHospital.set(hospitalId);
      client.clear();
      router.push('/');
    } catch (cause) {
      setError(errorMessage(cause));
      setPin('');
      setPending(false);
    }
  };

  return (
    <div className="relative grid min-h-dvh place-items-center bg-accent/40 p-4">
      <div className="absolute top-3 right-3"><ThemeToggle /></div>
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="flex flex-col items-center gap-3 text-center">
          <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground">
            <HeartPulse aria-hidden className="size-6" />
          </span>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-sm text-muted-foreground">Hospital Management System</p>
          </div>
        </div>
        <Card>
          <CardContent>
            <form onSubmit={signIn} className="flex flex-col gap-4">
              {problem && (
                <Alert variant="destructive" role="alert"><AlertDescription>{problem}</AlertDescription></Alert>
              )}
              {isNewHospital && (
                <Alert>
                  <AlertDescription>
                    This hospital has no staff yet. Sign in as the administrator with PIN 1234, then add them.
                  </AlertDescription>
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
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={pin}
                onChange={setPin}
              />
              <Button type="submit" size="lg" className="h-10" disabled={!staffId || pending}>
                {pending && <Spinner />}
                Sign in
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
