// Spec: §7.5 Dates and times
import { describe, expect, it } from 'vitest';
import { dateLine } from './format';

const base = { all_day: false, timezone: 'Europe/Berlin', end_local: null as string | null };
describe('dateLine', () => {
  it.each([
    [{ ...base, start_local: '2027-06-12T19:00' }, 'Sa., 12. Juni 2027, 19:00 Uhr'],
    [{ ...base, start_local: '2027-06-12T19:00', end_local: '2027-06-12T22:30' }, 'Sa., 12. Juni 2027, 19:00–22:30 Uhr'],
    [{ ...base, start_local: '2027-06-12T19:00', end_local: '2027-06-13T01:00' }, 'Sa., 12. Juni 2027, 19:00 Uhr – So., 13. Juni 2027, 01:00 Uhr'],
    [{ ...base, all_day: true, start_local: '2027-06-12' }, 'Sa., 12. Juni 2027, ganztägig'],
    [{ ...base, all_day: true, start_local: '2027-06-12', end_local: '2027-06-14' }, 'Sa., 12. Juni 2027 – Mo., 14. Juni 2027'],
  ])('%j', (e, expected) => expect(dateLine(e, 'Europe/Berlin')).toBe(expected));
  it('names a foreign time zone', () => {
    expect(dateLine({ ...base, timezone: 'Europe/Lisbon', start_local: '2027-06-12T19:00' }, 'Europe/Berlin')).toContain('(Europe/Lisbon)');
  });
});
