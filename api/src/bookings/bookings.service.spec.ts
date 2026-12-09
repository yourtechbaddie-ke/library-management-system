import { intervalsOverlap } from './bookings.service';

describe('space booking conflict rules', () => {
  const start = '2030-05-01T10:00:00.000Z';
  const end = '2030-05-01T11:00:00.000Z';

  it('rejects a partially overlapping booking', () => {
    expect(intervalsOverlap(start, end, '2030-05-01T10:30:00.000Z', '2030-05-01T11:30:00.000Z')).toBe(true);
  });

  it('rejects a booking contained inside an existing booking', () => {
    expect(intervalsOverlap(start, end, '2030-05-01T10:15:00.000Z', '2030-05-01T10:45:00.000Z')).toBe(true);
  });

  it('allows adjacent bookings because intervals are half-open', () => {
    expect(intervalsOverlap(start, end, end, '2030-05-01T12:00:00.000Z')).toBe(false);
  });

  it('allows non-overlapping bookings', () => {
    expect(intervalsOverlap(start, end, '2030-05-01T11:01:00.000Z', '2030-05-01T12:00:00.000Z')).toBe(false);
  });
});