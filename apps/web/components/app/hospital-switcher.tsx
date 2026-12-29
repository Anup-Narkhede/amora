'use client';

import { Building2, Check, ChevronsUpDown, Plus } from 'lucide-react';
import { useState } from 'react';
import { TextAreaField, TextField } from '@/components/app/fields';
import { FormDialog } from '@/components/app/form-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { hospitalStore, knownHospitals, lastHospital } from '@/features/hospitals/store';
import { useHospitals } from '@/features/hospitals/useHospitals';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import type { Session } from '@/features/session/types';
import { useSignOut } from '@/features/session/useSession';
import { useFacility } from '@/features/settings/useFacility';
import { useForm } from '@/lib/hooks';

export function HospitalSwitcher({ session }: { session: Session }) {
  const facility = useFacility();
  const signOut = useSignOut();
  const { hospitals } = useHospitals();
  const canAdd = isPhysicianOrAdmin(session.user);
  const [adding, setAdding] = useState(false);

  /** Each hospital has its own staff, so switching asks for a new sign-in. */
  const switchTo = async (hospitalId: string) => {
    lastHospital.set(hospitalId);
    await signOut();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-auto w-full justify-start gap-3 px-2 py-2 text-left whitespace-normal pointer-coarse:h-auto">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
              <Building2 aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 leading-snug font-semibold">{facility?.hospitalName ?? 'Hospital'}</span>
              <span className="block truncate text-xs font-normal text-muted-foreground">{facility?.city}</span>
            </span>
            <ChevronsUpDown aria-hidden className="text-muted-foreground" />
            <span className="sr-only">Switch hospital</span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-72">
          <DropdownMenuLabel>Hospitals</DropdownMenuLabel>
          <div className="max-h-72 overflow-y-auto">
            {hospitals.map((hospital) => (
              <DropdownMenuItem
                key={hospital.id}
                disabled={hospital.id === session.hospitalId}
                onSelect={() => void switchTo(hospital.id)}
              >
                <span className="min-w-0 flex-1 truncate">{hospital.name}</span>
                {hospital.id === session.hospitalId && <Check aria-label="Current" />}
              </DropdownMenuItem>
            ))}
          </div>
          {canAdd && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setAdding(true)}>
                <Plus /> Add hospital
              </DropdownMenuItem>
            </>
          )}
          {session.license.isRequired && (
            <>
              <DropdownMenuSeparator />
              <p className="px-2 py-1.5 text-xs text-muted-foreground">{session.license.statusMessage}</p>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {adding && <AddHospitalDialog onClose={() => setAdding(false)} onAdded={switchTo} />}
    </>
  );
}

function AddHospitalDialog({ onClose, onAdded }: { onClose: () => void; onAdded: (id: string) => Promise<void> }) {
  const { values, bind } = useForm({ name: '', city: '', phone: '', address: '', pin: '' });
  return (
    <FormDialog
      title="Add hospital"
      description="It starts empty with one administrator, who uses the PIN you choose here once. You'll be signed out so you can sign in there."
      submitLabel="Add and switch"
      onClose={onClose}
      onSubmit={async () => {
        const hospital = await hospitalStore.create(values);
        knownHospitals.add(hospital);
        await onAdded(hospital.id);
      }}
    >
      <TextField label="Hospital name" required {...bind('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="City" placeholder="Pune" {...bind('city')} />
        <TextField label="Phone" type="tel" {...bind('phone')} />
      </div>
      <TextAreaField label="Address" rows={2} {...bind('address')} />
      <TextField label="First PIN for the administrator" required inputMode="numeric" maxLength={10} autoComplete="off" hint="6 to 10 digits. They must change it when they sign in." {...bind('pin')} />
    </FormDialog>
  );
}
