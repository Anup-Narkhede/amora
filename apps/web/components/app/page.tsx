import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function Page({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className={cn('mx-auto flex w-full flex-col gap-6 p-4 sm:p-6 lg:p-8', narrow ? 'max-w-3xl' : 'max-w-7xl')}>
      {children}
    </div>
  );
}

export function PageHeader({ title, description, meta, children }: {
  title: string;
  description?: ReactNode;
  /** Shown beside the title, such as a status. */
  meta?: ReactNode;
  /** The page's main buttons. */
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
          {meta}
        </div>
        {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2 sm:max-w-[65%] sm:shrink-0 sm:justify-end">{children}</div>}
    </header>
  );
}

/** A titled block of the page. */
export function Section({ title, description, actions, children, padded = false }: {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  padded?: boolean;
}) {
  return (
    <Card className="gap-0 py-0">
      <div className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-4 py-2.5">
        <div>
          <h2 className="font-medium">{title}</h2>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      <div className={padded ? 'p-4' : undefined}>{children}</div>
    </Card>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'text-primary', note }: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: string;
  /** A line under the value, such as the change since last year. */
  note?: ReactNode;
}) {
  return (
    <Card size="sm">
      <CardContent className="flex items-start justify-between gap-3">
        <dl>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-2xl font-semibold tabular-nums">{value}</dd>
          {note && <dd className="mt-1 text-xs text-muted-foreground">{note}</dd>}
        </dl>
        <Icon aria-hidden className={cn('size-5 shrink-0', tone)} />
      </CardContent>
    </Card>
  );
}

export function PageLoading() {
  return (
    <Page>
      <div role="status" aria-label="Loading" className="flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-64 w-full" />
      </div>
    </Page>
  );
}
