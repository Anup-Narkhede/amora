'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Spinner } from '@/components/ui/spinner';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';

/**
 * A form in a pop-up. Mount it to open it, so it always starts fresh. `onSubmit` should throw to keep
 * it open with the reason shown.
 */
export function FormDialog({
  title, description, submitLabel, onSubmit, onClose, children, wide = false, disabled = false, extraActions,
}: {
  title: string;
  description?: string;
  submitLabel: string;
  onSubmit: () => Promise<unknown>;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  disabled?: boolean;
  /** More buttons beside submit. They get a function that saves and closes like submit does. */
  extraActions?: (save: (action: () => Promise<unknown>) => void, pending: boolean) => ReactNode;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const save = async (action: () => Promise<unknown>) => {
    setPending(true);
    setError('');
    try {
      await action();
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
      setPending(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !pending && onClose()}>
      <DialogContent
        className={cn(
          'flex max-h-[calc(100dvh-2rem)] flex-col gap-0 p-0',
          wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
        )}
        aria-describedby={description ? undefined : ''}
      >
        <DialogHeader className="border-b px-5 py-4 pr-12">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form
          className="flex min-h-0 flex-1 flex-col"
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            void save(onSubmit);
          }}
        >
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {children}
          </div>
          <div className="flex flex-wrap justify-end gap-2 border-t bg-muted/40 px-5 py-3">
            <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            {extraActions?.((action) => void save(action), pending || disabled)}
            <Button type="submit" disabled={pending || disabled}>
              {pending && <Spinner />}
              {submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
