import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: 'right';
  /** The row's name. Shown as the heading of the card on phones. */
  primary?: boolean;
  /** Buttons: no heading is shown. */
  actions?: boolean;
}

/**
 * Every list in the app. A table on wide screens; on phones each row becomes a card, so nothing
 * needs sideways scrolling.
 */
export function DataTable<T>({
  label, columns, rows, rowKey, loading = false, error, empty,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  error?: string;
  empty: ReactNode;
}) {
  if (error) return <p role="alert" className="p-6 text-center text-sm text-destructive">{error}</p>;
  if (loading) {
    return (
      <div role="status" aria-label={`Loading ${label.toLowerCase()}`} className="flex flex-col gap-3 p-4">
        {[0, 1, 2].map((row) => <Skeleton key={row} className="h-9 w-full" />)}
      </div>
    );
  }
  if (rows.length === 0) return <p className="p-8 text-center text-sm text-muted-foreground">{empty}</p>;

  // Roles are spelled out because changing `display` for phones would otherwise drop them.
  return (
    <table role="table" aria-label={label} className="block w-full text-sm md:table">
      <thead role="rowgroup" className="hidden border-b bg-muted/50 md:table-header-group">
        <tr role="row">
          {columns.map((column) => (
            <th
              key={column.header}
              role="columnheader"
              className={cn('px-4 py-2.5 text-left text-xs font-medium whitespace-nowrap text-muted-foreground', column.align === 'right' && 'text-right')}
            >
              {column.actions ? <span className="sr-only">{column.header}</span> : column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block divide-y md:table-row-group">
        {rows.map((row) => (
          <tr key={rowKey(row)} role="row" className="flex flex-col gap-1.5 p-4 transition-colors md:table-row md:p-0 md:hover:bg-muted/40">
            {columns.map((column) => (
              <td
                key={column.header}
                role="cell"
                data-label={column.primary || column.actions ? undefined : column.header}
                className={cn(
                  'flex items-start justify-between gap-4 md:table-cell md:px-4 md:py-3 md:align-middle',
                  'before:shrink-0 before:text-muted-foreground before:content-[attr(data-label)] md:before:content-none',
                  column.primary && 'justify-start text-base font-medium before:content-none md:text-sm',
                  column.align === 'right' && 'md:text-right',
                  column.actions && 'justify-start before:content-none pt-2 md:pt-3 md:text-right'
                )}
              >
                {column.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
