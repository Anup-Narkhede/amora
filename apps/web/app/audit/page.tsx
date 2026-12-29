'use client';

import { useInfiniteQuery } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField, TextField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge, type Tone } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { auditStore } from '@/features/audit/store';
import type { AuditEntry, AuditKind } from '@/features/audit/types';
import { isPhysicianOrAdmin } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { staffStore } from '@/features/staff/store';
import { errorMessage } from '@/lib/errors';
import { useCollection } from '@/lib/hooks';

const KINDS: Record<AuditKind, { label: string; tone: Tone }> = {
  VIEW: { label: 'Viewed', tone: 'neutral' },
  CHANGE: { label: 'Changed', tone: 'info' },
  SIGN_IN: { label: 'Signed in', tone: 'success' },
  SIGN_IN_FAILED: { label: 'Wrong PIN', tone: 'danger' },
  SIGN_OUT: { label: 'Signed out', tone: 'neutral' },
  DENIED: { label: 'Refused', tone: 'warning' },
};

export default function AuditPage() {
  return (
    <Suspense fallback={<PageLoading />}>
      <ActivityLog />
    </Suspense>
  );
}

function ActivityLog() {
  const router = useRouter();
  const patientId = useSearchParams().get('patient') ?? '';
  const session = useSession();
  const isAdmin = isPhysicianOrAdmin(session?.user);
  const { data: staff } = useCollection(session?.hospitalId ?? null, staffStore);
  const [filters, setFilters] = useState({ kind: '', staffId: '', date: '' });
  const [opened, setOpened] = useState<AuditEntry | null>(null);
  const { data, error, isPending, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: [session?.hospitalId, 'audit', filters, patientId],
    queryFn: ({ pageParam }) => auditStore.list({ ...filters, patientId, before: pageParam }),
    initialPageParam: '',
    getNextPageParam: (page) => page.next,
    enabled: isAdmin,
  });

  useEffect(() => {
    if (session && !isAdmin) router.replace('/');
  }, [session, isAdmin, router]);
  if (!session || !isAdmin) return <PageLoading />;

  const entries = data?.pages.flatMap((page) => page.entries) ?? [];
  const patientName = entries.find((entry) => entry.patientId === patientId)?.patientName;
  const set = (name: keyof typeof filters) => (value: string) => setFilters((current) => ({ ...current, [name]: value }));

  return (
    <Page>
      <PageHeader title="Activity log" description="Who viewed or changed what. No one can edit or delete these entries.">
        {patientId && (
          <Button variant="outline" onClick={() => router.push('/audit')}><X /> Show every patient</Button>
        )}
      </PageHeader>
      <div className="grid gap-3 sm:max-w-2xl sm:grid-cols-3">
        <SelectField
          label="Activity"
          value={filters.kind}
          onChange={set('kind')}
          options={[{ value: '', label: 'Everything' }, ...Object.entries(KINDS).map(([value, { label }]) => ({ value, label }))]}
        />
        <SelectField
          label="Person"
          value={filters.staffId}
          onChange={set('staffId')}
          options={[{ value: '', label: 'Everyone' }, ...staff.map((member) => ({ value: member.id, label: member.staffName }))]}
        />
        <TextField label="Day" type="date" value={filters.date} onChange={set('date')} />
      </div>
      <Section title={patientId ? `Activity for ${patientName ?? 'this patient'}` : 'Activity'}>
        <DataTable
          label="Activity"
          rows={entries}
          rowKey={(entry) => entry.id}
          loading={isPending}
          error={error ? errorMessage(error) : undefined}
          empty="Nothing recorded for these choices."
          columns={[
            { header: 'What', primary: true, cell: (entry) => entry.summary },
            { header: 'Activity', cell: (entry) => <StatusBadge tone={KINDS[entry.kind].tone}>{KINDS[entry.kind].label}</StatusBadge> },
            { header: 'Patient', cell: (entry) => entry.patientName ?? 'None' },
            { header: 'Person', cell: (entry) => entry.staffName },
            { header: 'Time', cell: (entry) => <span className="whitespace-nowrap tabular-nums">{entry.time}</span> },
            {
              header: 'Actions',
              actions: true,
              cell: (entry) =>
                (Boolean(entry.details) || entry.ip) && (
                  <Button variant="ghost" size="sm" aria-label={`Details of ${entry.summary}, ${entry.time}`} onClick={() => setOpened(entry)}>Details</Button>
                ),
            },
          ]}
        />
        {hasNextPage && (
          <div className="border-t p-3 text-center">
            <Button variant="outline" size="sm" disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>Show older</Button>
          </div>
        )}
      </Section>
      {opened && (
        <Dialog open onOpenChange={(open) => !open && setOpened(null)}>
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle>{opened.summary}</DialogTitle>
              <DialogDescription>{opened.staffName}, {opened.time}{opened.ip && `, from ${opened.ip}`}</DialogDescription>
            </DialogHeader>
            {Boolean(opened.details) && (
              <pre className="max-h-96 overflow-auto rounded-lg bg-muted p-3 text-xs whitespace-pre-wrap">{JSON.stringify(opened.details, null, 2)}</pre>
            )}
          </DialogContent>
        </Dialog>
      )}
    </Page>
  );
}
