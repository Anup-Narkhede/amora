/** Reads an amount from text such as "₹1,500", "Rs. 1,500" or "1200". Unreadable input gives 0. */
export function parsePrice(raw: unknown): number {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const match = String(raw ?? '').match(/\d[\d,]*(?:\.\d+)?/);
  return match ? Number(match[0].replace(/,/g, '')) : 0;
}

/** For chart axes: 950 → "₹950", 20000 → "₹20K", 150000 → "₹1.5L", 25000000 → "₹2.5Cr" */
export function formatRupeesShort(amount: number): string {
  const [size, unit] = amount >= 1e7 ? [1e7, 'Cr'] : amount >= 1e5 ? [1e5, 'L'] : amount >= 1e3 ? [1e3, 'K'] : [1, ''];
  return `₹${Number((amount / size).toFixed(1))}${unit}`;
}

/** 1500 → "₹1,500", 1500.5 → "₹1,500.50" */
export function formatRupees(amount: number | string): string {
  const value = Number(amount) || 0;
  return value.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
  });
}
