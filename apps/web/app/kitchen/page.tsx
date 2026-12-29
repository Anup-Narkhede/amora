'use client';

import { Printer } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { PrintDocument, PrintTable, usePrint } from '@/components/print/print';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DIET_STATUSES } from '@/features/ipd/logic';
import { mealOrderStore } from '@/features/ipd/store';
import type { MealOrder } from '@/features/ipd/types';
import { shortStatus } from '@/features/patients/logic';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { formatDate, todayLocal } from '@/lib/dates';
import { useAction, useQuery } from '@/lib/hooks';

export default function KitchenPage() {
  const session = useSession('kitchen');
  const [range, setRange] = useState('today');
  const date = range === 'today' ? todayLocal() : null;
  const { data: orders, loading, error } = useQuery<MealOrder[]>(
    session && [session.hospitalId, 'meal-orders', date],
    () => mealOrderStore.list(date),
    []
  );
  const { run } = useAction();
  const { print, printArea } = usePrint();
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'kitchen', 'edit');

  return (
    <Page>
      <PageHeader title="Kitchen" description="Pathya Aahar meals for admitted patients">
        <Button variant="outline" disabled={orders.length === 0} onClick={() => print(<KitchenPrint orders={orders} />)}>
          <Printer /> Print list
        </Button>
      </PageHeader>
      <Tabs value={range} onValueChange={setRange} className="gap-4">
        <TabsList>
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="all">All dates</TabsTrigger>
        </TabsList>
        <TabsContent value={range}>
          <Section title={`Meals (${orders.length})`}>
            <DataTable
              label="Meals"
              rows={orders}
              rowKey={(order) => order.id}
              loading={loading}
              error={error}
              empty={date ? 'No meals ordered today.' : 'No meals ordered.'}
              columns={[
                { header: 'Patient', primary: true, cell: (order) => order.patientName },
                { header: 'Room', cell: (order) => shortStatus(order.roomInfo) },
                { header: 'Meal', cell: (order) => order.meal },
                { header: 'Instructions', cell: (order) => <span className="font-medium max-md:text-right">{order.directives}</span> },
                { header: 'Date', cell: (order) => <span className="whitespace-nowrap tabular-nums">{order.date}</span> },
                {
                  header: 'Status',
                  cell: (order) => (
                    <SelectField
                      label={`Status of ${order.meal} for ${order.patientName}`}
                      hideLabel
                      className="w-48"
                      disabled={!canEdit}
                      options={DIET_STATUSES}
                      value={order.status}
                      onChange={(status) => void run(() => mealOrderStore.setStatus(order.id, status))}
                    />
                  ),
                },
              ]}
            />
          </Section>
        </TabsContent>
      </Tabs>
      {printArea}
    </Page>
  );
}

function KitchenPrint({ orders }: { orders: MealOrder[] }) {
  return (
    <PrintDocument title={`Kitchen list, ${formatDate()}`}>
      <PrintTable
        headers={['Room', 'Patient', 'Meal', 'Instructions', 'Status']}
        rows={orders.map((order) => [shortStatus(order.roomInfo), order.patientName, order.meal, order.directives, order.status])}
      />
    </PrintDocument>
  );
}
