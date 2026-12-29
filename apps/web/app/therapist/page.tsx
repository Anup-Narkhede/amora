'use client';

import { DataTable } from '@/components/app/data-table';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { StatusBadge } from '@/components/app/status-badge';
import { shortStatus } from '@/features/patients/logic';
import type { ScheduleDay, ScheduledTherapy } from '@/features/schedule/logic';
import { scheduleStore } from '@/features/schedule/store';
import { useSession } from '@/features/session/useSession';
import { useQuery } from '@/lib/hooks';
import { cn } from '@/lib/utils';

export default function TherapySchedulePage() {
  const session = useSession();
  const { data: therapies, loading, error } = useQuery<ScheduledTherapy[]>(
    session && [session.hospitalId, 'schedule'],
    scheduleStore.list,
    []
  );
  if (!session) return <PageLoading />;
  const today = therapies.filter((therapy) => therapy.dailyBreakdown.some((day) => day.statusTag === 'TODAY'));

  return (
    <Page>
      <PageHeader
        title="Therapy schedule"
        description={new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
      />
      <Section title={`Due today (${today.length})`}>
        <DataTable
          label="Due today"
          rows={today}
          rowKey={(therapy) => therapy.uniqueKey}
          loading={loading}
          error={error}
          empty="No therapies due today."
          columns={[
            { header: 'Patient', primary: true, cell: (therapy) => therapy.patientName },
            { header: 'Therapy', cell: (therapy) => therapy.therapyName },
            {
              header: 'Day',
              cell: (therapy) => {
                const day = therapy.dailyBreakdown.find((item) => item.statusTag === 'TODAY')!;
                return <span className="whitespace-nowrap">{day.dayNum} of {therapy.dailyBreakdown.length}</span>;
              },
            },
            { header: 'Where', cell: (therapy) => shortStatus(therapy.roomInfo) },
            { header: 'Instructions', cell: (therapy) => <span className="max-md:text-right">{therapy.notes || 'None'}</span> },
          ]}
        />
      </Section>
      {therapies.map((therapy) => (
        <Section
          key={therapy.uniqueKey}
          title={therapy.patientName}
          description={`${therapy.therapyName} · ${therapy.dailyBreakdown.length} days · ${therapy.uhid}`}
          padded
        >
          <ol className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
            {therapy.dailyBreakdown.map((day) => <Day key={day.dayNum} day={day} />)}
          </ol>
        </Section>
      ))}
    </Page>
  );
}

function Day({ day }: { day: ScheduleDay }) {
  return (
    <li
      aria-current={day.statusTag === 'TODAY' ? 'date' : undefined}
      className={cn(
        'flex flex-col gap-1 rounded-lg border px-3 py-2 text-sm',
        day.statusTag === 'TODAY' && 'border-primary bg-accent',
        day.statusTag === 'PAST' && 'bg-muted/60 text-muted-foreground'
      )}
    >
      <span className="flex items-center justify-between gap-1 text-xs">
        Day {day.dayNum}
        {day.statusTag === 'TODAY' && <StatusBadge tone="success">Today</StatusBadge>}
      </span>
      <span className="font-medium">{day.dateFormatted}</span>
    </li>
  );
}
