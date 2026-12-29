import { TextField } from '@/components/app/fields';
import type { Readings } from '../types';

/** BP and the other readings, the same wherever they're taken. All can be left blank. */
export function ReadingsFields({ bind, className = 'grid grid-cols-2 gap-4 sm:grid-cols-3' }: {
  bind: (name: keyof Readings) => { value: string; onChange: (value: string) => void };
  className?: string;
}) {
  return (
    <div className={className}>
      <TextField label="BP (mmHg)" placeholder="120/80" autoComplete="off" {...bind('bp')} />
      <TextField label="Pulse (bpm)" inputMode="numeric" autoComplete="off" {...bind('pulse')} />
      <TextField label="Temp (°F)" inputMode="decimal" autoComplete="off" {...bind('temp')} />
      <TextField label="Weight (kg)" inputMode="decimal" autoComplete="off" {...bind('weight')} />
      <TextField label="SpO₂ (%)" inputMode="numeric" autoComplete="off" {...bind('spo2')} />
      <TextField label="Breaths (/min)" inputMode="numeric" autoComplete="off" {...bind('respRate')} />
    </div>
  );
}
