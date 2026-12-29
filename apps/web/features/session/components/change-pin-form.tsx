'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { TextField } from '@/components/app/fields';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { pinProblem } from '@/features/staff/logic';
import { errorMessage } from '@/lib/errors';
import { useForm } from '@/lib/hooks';
import { sessionStore } from '../store';

const PIN_FIELD = { type: 'password', inputMode: 'numeric', maxLength: 10, required: true } as const;

export function ChangePinForm({ onDone }: { onDone?: () => void }) {
  const client = useQueryClient();
  const { values, bind } = useForm({ current: '', next: '', again: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const problem = pinProblem(values.next) ?? (values.next === values.again ? null : 'The two new PINs are different.');
    setError(problem ?? '');
    if (problem) return;
    setPending(true);
    try {
      await sessionStore.changePin({ current: values.current, next: values.next });
      await client.invalidateQueries();
      toast.success('PIN changed. Your other devices have been signed out.');
      onDone?.();
    } catch (cause) {
      setError(errorMessage(cause));
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}
      <TextField label="Current PIN" autoComplete="current-password" {...PIN_FIELD} {...bind('current')} />
      <TextField label="New PIN" autoComplete="new-password" hint="6 to 10 digits, not a run like 123456." {...PIN_FIELD} {...bind('next')} />
      <TextField label="New PIN again" autoComplete="new-password" {...PIN_FIELD} {...bind('again')} />
      <Button type="submit" disabled={pending}>{pending && <Spinner />}Change PIN</Button>
    </form>
  );
}
