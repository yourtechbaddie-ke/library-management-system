import { calculateFine } from './fine-calculator';
describe('calculateFine', () => {
  const due = new Date('2026-12-10T12:00:00.000Z');
  it('returns zero on the due date', () => {
    expect(calculateFine(due, new Date('2026-12-10T23:59:00.000Z'), 25)).toBe(0);
  });
  it('charges each overdue UTC calendar day', () => {
    expect(calculateFine(due, new Date('2026-12-13T00:01:00.000Z'), 25)).toBe(75);
  });
  it('rejects negative rates', () => {
    expect(() => calculateFine(due, new Date('2026-12-11Z'), -1)).toThrow(RangeError);
  });
});