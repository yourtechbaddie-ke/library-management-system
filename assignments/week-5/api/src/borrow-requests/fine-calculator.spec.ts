import { calculateFine } from './fine-calculator';

describe('calculateFine', () => {
  const due = new Date('2026-12-10T12:00:00.000Z');

  it('returns zero when returned before the due date', () => {
    expect(calculateFine(due, new Date('2026-12-09T23:59:00.000Z'), 25)).toBe(0);
  });

  it('returns zero throughout the due date', () => {
    expect(calculateFine(due, new Date('2026-12-10T23:59:00.000Z'), 25)).toBe(0);
  });

  it('charges each overdue UTC calendar day', () => {
    expect(calculateFine(due, new Date('2026-12-13T00:01:00.000Z'), 25)).toBe(75);
  });

  it('rounds the total to two decimal places', () => {
    expect(calculateFine(due, new Date('2026-12-12T00:00:00.000Z'), 12.345)).toBe(24.69);
  });

  it('rejects invalid dates', () => {
    expect(() => calculateFine(new Date('invalid'), new Date(), 25)).toThrow(TypeError);
  });

  it('rejects negative rates', () => {
    expect(() => calculateFine(due, new Date('2026-12-11Z'), -1)).toThrow(RangeError);
  });

  it('rejects non-finite rates', () => {
    expect(() => calculateFine(due, new Date('2026-12-11Z'), Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
