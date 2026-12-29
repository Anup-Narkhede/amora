import type { Invoice } from './types';

export interface GstRow {
  gstRate: number;
  taxable: number;
  /** Central and state GST: half each, because treatment is supplied where the hospital is. */
  cgst: number;
  sgst: number;
  invoices: number;
}

const roundPaise = (amount: number) => Math.round((amount + Number.EPSILON) * 100) / 100;

export function splitGst(tax: number): { cgst: number; sgst: number } {
  const cgst = roundPaise(tax / 2);
  return { cgst, sgst: roundPaise(tax - cgst) };
}

/** Sales by GST rate, exempt ones first. */
export function gstSummary(invoices: Invoice[]): GstRow[] {
  const rows = new Map<number, { taxable: number; tax: number; invoices: Set<string> }>();
  for (const invoice of invoices) {
    for (const item of invoice.items) {
      const row = rows.get(item.gstRate) ?? { taxable: 0, tax: 0, invoices: new Set<string>() };
      row.taxable += item.taxable;
      row.tax += item.tax;
      row.invoices.add(invoice.id);
      rows.set(item.gstRate, row);
    }
  }
  return [...rows]
    .sort(([a], [b]) => a - b)
    .map(([gstRate, row]) => ({
      gstRate, taxable: roundPaise(row.taxable), ...splitGst(roundPaise(row.tax)), invoices: row.invoices.size,
    }));
}

/** A leading =, +, - or @ would make a spreadsheet run the text as a formula. */
const cell = (value: string | number) => {
  const text = typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? `'${value}` : String(value);
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

/** One line per bill item, for the accountant. */
export function gstCsv(invoices: Invoice[]): string {
  const header = ['Invoice', 'Date', 'Patient', 'Description', 'SAC', 'Taxable value', 'GST %', 'CGST', 'SGST', 'Total'];
  const lines = invoices.flatMap((invoice) =>
    invoice.items.map((item) => {
      const { cgst, sgst } = splitGst(item.tax);
      return [
        invoice.invoiceNo, invoice.date, invoice.patientName, item.description, item.sacCode, item.taxable, item.gstRate, cgst, sgst,
        roundPaise(item.taxable + item.tax),
      ];
    })
  );
  return [header, ...lines].map((line) => line.map(cell).join(',')).join('\r\n');
}
