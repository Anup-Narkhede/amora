'use client';

import { BellRing, CircleAlert, IndianRupee, Pencil, Plus } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { Page, PageHeader, PageLoading, Section, StatCard } from '@/components/app/page';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ClaimTable } from '@/features/claims/components/claim-table';
import { InsurerDialog } from '@/features/claims/components/insurer-dialog';
import { isFollowUpDue, isOpen, outstanding, owed, sortByUrgency, summariseInsurers } from '@/features/claims/logic';
import { claimStore, insurerStore } from '@/features/claims/store';
import type { Claim, Insurer } from '@/features/claims/types';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { todayLocal } from '@/lib/dates';
import { useCollection } from '@/lib/hooks';
import { formatRupees } from '@/lib/money';

const sum = (claims: Claim[], amount: (claim: Claim) => number) => claims.reduce((total, claim) => total + amount(claim), 0);

export default function ClaimsPage() {
  const session = useSession('billing');
  const hospitalId = session?.hospitalId ?? null;
  const { data: claims, loading, error } = useCollection(hospitalId, claimStore);
  const { data: insurers } = useCollection(hospitalId, insurerStore);
  const [editing, setEditing] = useState<Insurer | 'new' | null>(null);
  if (!session || loading) return <PageLoading />;

  const today = todayLocal();
  const open = sortByUrgency(claims.filter((claim) => isOpen(claim.status)));
  const due = open.filter((claim) => isFollowUpDue(claim, today));
  const saidPaid = open.filter((claim) => claim.status === 'MARKED_PAID');
  const closed = claims.filter((claim) => !isOpen(claim.status));
  const summaries = new Map(summariseInsurers(claims, today).map((summary) => [summary.id, summary]));
  const rows = [...insurers].sort((a, b) => (summaries.get(b.id)?.owed ?? 0) - (summaries.get(a.id)?.owed ?? 0));
  const { user } = session;
  const canEdit = can(user, 'billing', 'edit');

  return (
    <Page>
      <PageHeader title="Insurance claims" description="Every claim, until the money reaches your bank" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Insurers owe you" value={formatRupees(sum(open, owed))} icon={IndianRupee} note={`${open.length} open ${open.length === 1 ? 'claim' : 'claims'}`} />
        <StatCard label="To follow up today" value={due.length} icon={BellRing} tone="text-warning" />
        <StatCard
          label="They say paid, not received"
          value={formatRupees(sum(saidPaid, outstanding))}
          icon={CircleAlert}
          tone="text-destructive"
          note={`${saidPaid.length} ${saidPaid.length === 1 ? 'claim' : 'claims'}`}
        />
      </div>

      <Tabs defaultValue={due.length > 0 ? 'due' : 'open'} className="gap-4">
        <TabsList className="grid h-auto! w-full grid-cols-2 sm:inline-flex sm:w-fit [&>*]:min-h-8 pointer-coarse:[&>*]:min-h-10">
          <TabsTrigger value="due">Follow up today ({due.length})</TabsTrigger>
          <TabsTrigger value="open">Open ({open.length})</TabsTrigger>
          <TabsTrigger value="closed">Closed ({closed.length})</TabsTrigger>
          <TabsTrigger value="insurers">Insurers ({insurers.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="due">
          <Section title="Follow up today" description="Most overdue first">
            <ClaimTable label="Claims to follow up" claims={due} user={user} error={error} empty="Nothing to follow up today." />
          </Section>
        </TabsContent>
        <TabsContent value="open">
          <Section title="Open claims">
            <ClaimTable
              label="Open claims"
              claims={open}
              user={user}
              error={error}
              empty="No open claims. Add insurance on a patient's record, then choose how much the insurer pays when you make the bill."
            />
          </Section>
        </TabsContent>
        <TabsContent value="closed">
          <Section title="Closed claims">
            <ClaimTable label="Closed claims" claims={closed} user={user} error={error} empty="No closed claims yet." />
          </Section>
        </TabsContent>
        <TabsContent value="insurers">
          <Section title="Insurers" actions={canEdit && <Button variant="outline" size="sm" onClick={() => setEditing('new')}><Plus /> Add insurer</Button>}>
            <DataTable
              label="Insurers"
              rows={rows}
              rowKey={(insurer) => insurer.id}
              empty="No insurers yet."
              columns={[
                { header: 'Insurer', primary: true, cell: (insurer) => insurer.name },
                { header: 'Claims email', cell: (insurer) => <span className="break-all max-md:text-right">{insurer.email || 'Not given'}</span> },
                { header: 'Open claims', align: 'right', cell: (insurer) => <span className="tabular-nums">{summaries.get(insurer.id)?.openClaims ?? 0}</span> },
                { header: 'Owes you', align: 'right', cell: (insurer) => <span className="font-medium whitespace-nowrap tabular-nums">{formatRupees(summaries.get(insurer.id)?.owed ?? 0)}</span> },
                {
                  header: 'Usually pays in',
                  align: 'right',
                  cell: (insurer) => {
                    const days = summaries.get(insurer.id)?.averageDays;
                    return <span className="whitespace-nowrap tabular-nums">{days === null || days === undefined ? 'Not known yet' : `${days} days`}</span>;
                  },
                },
                { header: 'Remind every', align: 'right', cell: (insurer) => <span className="whitespace-nowrap tabular-nums">{insurer.followUpDays} days</span> },
                {
                  header: 'Actions',
                  actions: true,
                  cell: (insurer) => canEdit && <Button variant="ghost" size="icon-sm" aria-label={`Edit ${insurer.name}`} onClick={() => setEditing(insurer)}><Pencil /></Button>,
                },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>
      {editing && <InsurerDialog insurer={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </Page>
  );
}
