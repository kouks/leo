import { expect, it } from 'vitest';

import { clock, dayAndClock } from './clock';

/** Local times, so the test is right in every time zone. */
const at = (day: number, hours: number, minutes: number) =>
  new Date(2026, 0, day, hours, minutes).toISOString();
const NOW = new Date(2026, 0, 5, 18, 0).getTime();

it('says the time of day', () => {
  expect(clock(at(5, 9, 5))).toBe('09:05');
});

it('says the day too, unless it is today', () => {
  expect(dayAndClock(at(5, 0, 1), NOW)).toBe('00:01');
  expect(dayAndClock(at(4, 23, 59), NOW)).toBe('4 Jan, 23:59');
});
