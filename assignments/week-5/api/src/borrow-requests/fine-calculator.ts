/** UTC calendar-day policy: the due date is free; each later UTC day incurs
 * ratePerDay. Results are rounded to two decimal places. */
export function calculateFine(dueDate: Date, returnDate: Date, ratePerDay: number): number {
  if (!(dueDate instanceof Date) || Number.isNaN(dueDate.getTime()) ||
      !(returnDate instanceof Date) || Number.isNaN(returnDate.getTime())) {
    throw new TypeError('dueDate and returnDate must be valid dates');
  }
  if (!Number.isFinite(ratePerDay) || ratePerDay < 0) {
    throw new RangeError('ratePerDay must be a finite non-negative number');
  }
  const utcDay = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const days = Math.max(0, Math.floor((utcDay(returnDate) - utcDay(dueDate)) / 86400000));
  return Math.round((days * ratePerDay + Number.EPSILON) * 100) / 100;
}