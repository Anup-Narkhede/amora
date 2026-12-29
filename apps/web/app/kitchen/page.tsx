'use client';

import { Printer } from 'lucide-react';
import { useState } from 'react';
import { DataTable } from '@/components/app/data-table';
import { SelectField } from '@/components/app/fields';
import { Page, PageHeader, PageLoading, Section } from '@/components/app/page';
import { PrintDocument, PrintTable, usePrint } from '@/components/print/print';
import { StatusBadge } from '@/components/app/status-badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MealContent } from '@/features/ipd/components/meal-content';
import { DIET_STATUSES, MEAL_STOPPED } from '@/features/ipd/logic';
import { mealOrderStore } from '@/features/ipd/store';
import type { MealOrder } from '@/features/ipd/types';
import { isHospitalized, shortStatus } from '@/features/patients/logic';
import { can } from '@/features/session/logic';
import { useSession } from '@/features/session/useSession';
import { addDays, formatDate, todayLocal } from '@/lib/dates';
import { useAction, useQuery } from '@/lib/hooks';

export default function KitchenPage() {
  const session = useSession('kitchen');
  const [range, setRange] = useState('today');
  const date = range === 'all' ? null : addDays(todayLocal(), range === 'today' ? 0 : 1);
  const { data: orders, loading, error } = useQuery<MealOrder[]>(
    session && [session.hospitalId, 'meal-orders', date],
    () => mealOrderStore.list(date),
    []
  );
  const { run } = useAction();
  const { print, printArea } = usePrint();
  if (!session) return <PageLoading />;
  const canEdit = can(session.user, 'kitchen', 'edit');
  const toCook = orders.filter((order) => order.status !== MEAL_STOPPED);

  return (
    <Page>
      <PageHeader title="Kitchen" description="Pathya Aahar meals for admitted patients">
        <Button variant="outline" disabled={toCook.length === 0} onClick={() => print(<KitchenPrint orders={toCook} title={date ? formatDate(new Date(`${date}T12:00`)) : 'all dates'} />)}>
          <Printer /> Print list
        </Button>
      </PageHeader>
      <Tabs value={range} onValueChange={setRange} className="gap-4">
        <TabsList>
          <TabsTrigger value="today">Today</TabsTrigger>
          <TabsTrigger value="tomorrow">Tomorrow</TabsTrigger>
          <TabsTrigger value="all">All dates</TabsTrigger>
        </TabsList>
        <TabsContent value={range}>
          <Section title={`Meals (${toCook.length})`}>
            <DataTable
              label="Meals"
              rows={orders}
              rowKey={(order) => order.id}
              loading={loading}
              error={error}
              empty={date ? `No meals ordered for ${range}.` : 'No meals ordered.'}
              columns={[
                { header: 'Patient', primary: true, cell: (order) => order.patientName },
                { header: 'Room', cell: (order) => shortStatus(order.roomInfo) },
                { header: 'Meal', cell: (order) => order.meal },
                { header: 'What', cell: (order) => <MealContent meal={order} /> },
                { header: 'Date', cell: (order) => <span className="whitespace-nowrap tabular-nums">{order.date}</span> },
                {
                  header: 'Status',
                  cell: (order) => order.status === MEAL_STOPPED ? (
                    <StatusBadge tone="neutral">{isHospitalized(order.roomInfo) ? "Stopped: don't make it" : 'Stopped: patient went home'}</StatusBadge>
                  ) : (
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

function KitchenPrint({ orders, title }: { orders: MealOrder[]; title: string }) {
  return (
    <PrintDocument title={`Kitchen list, ${title}`}>
      <PrintTable
        headers={['Room', 'Patient', 'Date', 'Meal', 'What', 'Status']}
        rows={orders.map((order) => [shortStatus(order.roomInfo), order.patientName, order.date, order.meal, [order.directives, order.details, order.note].filter(Boolean).join('. '), order.status])}
      />
    </PrintDocument>
  );
}
