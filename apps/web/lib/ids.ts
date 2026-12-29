export function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * The next number in a series: ("INV-2026-", ["INV-2026-002"], 3) → "INV-2026-003".
 * Numbers with another prefix are ignored.
 */
export function nextNumber(prefix: string, existing: (string | undefined)[], digits: number): string {
  const highest = existing.reduce((max, value) => {
    if (!value?.startsWith(prefix)) return max;
    const suffix = value.slice(prefix.length);
    return /^\d+$/.test(suffix) ? Math.max(max, Number(suffix)) : max;
  }, 0);
  return prefix + String(highest + 1).padStart(digits, '0');
}
