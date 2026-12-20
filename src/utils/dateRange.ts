export type CustomRangeUnit = 'days' | 'months' | 'years';

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeRelativeDateRange(
  amount: number,
  unit: CustomRangeUnit
): { start: string; end: string } {
  const safeAmount = Math.max(1, Math.floor(amount || 1));
  const end = new Date();
  const start = new Date(end);

  if (unit === 'days') {
    start.setDate(end.getDate() - (safeAmount - 1));
  } else if (unit === 'months') {
    start.setMonth(end.getMonth() - safeAmount);
  } else {
    start.setFullYear(end.getFullYear() - safeAmount);
  }

  return {
    start: toIsoDate(start),
    end: toIsoDate(end),
  };
}
