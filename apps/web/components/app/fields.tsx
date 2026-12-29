'use client';

import { useId, type ReactNode } from 'react';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface FieldProps {
  label: string;
  hint?: string;
  required?: boolean;
  /** Hides the label visually, for rows where a heading already explains the field. */
  hideLabel?: boolean;
  className?: string;
}

function Wrapper({
  id, label, hint, required, hideLabel, className, children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <Label htmlFor={id} className={hideLabel ? 'sr-only' : undefined}>
        {label}
        {required && <span aria-hidden className="text-destructive">*</span>}
      </Label>
      {children}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

type Native<Tag extends 'input' | 'textarea' | 'select'> = Omit<
  React.ComponentProps<Tag>,
  'value' | 'onChange' | 'className' | 'id' | 'size'
>;
type Bound = { value: string; onChange: (value: string) => void };

export function TextField({ label, hint, required, hideLabel, className, onChange, ...input }: FieldProps & Bound & Native<'input'>) {
  const id = useId();
  return (
    <Wrapper {...{ id, label, hint, required, hideLabel, className }}>
      <Input
        id={id}
        required={required}
        aria-describedby={hint && `${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
        {...input}
      />
    </Wrapper>
  );
}

export function TextAreaField({ label, hint, required, hideLabel, className, onChange, ...input }: FieldProps & Bound & Native<'textarea'>) {
  const id = useId();
  return (
    <Wrapper {...{ id, label, hint, required, hideLabel, className }}>
      <Textarea
        id={id}
        required={required}
        aria-describedby={hint && `${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
        {...input}
      />
    </Wrapper>
  );
}

export type Option = string | { value: string; label: string; disabled?: boolean };

export function SelectField({
  label, hint, required, hideLabel, className, onChange, options, ...input
}: FieldProps & Bound & Native<'select'> & { options: readonly Option[] }) {
  const id = useId();
  return (
    <Wrapper {...{ id, label, hint, required, hideLabel, className }}>
      <NativeSelect
        id={id}
        required={required}
        aria-describedby={hint && `${id}-hint`}
        onChange={(event) => onChange(event.target.value)}
        {...input}
      >
        {options.map((option) => {
          const item = typeof option === 'string' ? { value: option, label: option } : option;
          return (
            <NativeSelectOption key={item.value} value={item.value} disabled={item.disabled}>
              {item.label}
            </NativeSelectOption>
          );
        })}
      </NativeSelect>
    </Wrapper>
  );
}

export function CheckboxField({
  label, checked, onChange, disabled, children, hideLabel,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  children?: ReactNode;
  hideLabel?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-9 items-center gap-3 pointer-coarse:min-h-11">
      <Checkbox id={id} checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
      <Label htmlFor={id} className={hideLabel ? 'sr-only' : 'flex-1 leading-snug font-normal'}>
        {label}
      </Label>
      {children}
    </div>
  );
}
