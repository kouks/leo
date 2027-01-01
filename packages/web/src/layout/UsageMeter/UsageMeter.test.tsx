import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { PlanUsage } from '@leo/core/executor';

import { UsageMeter } from './UsageMeter';

const at = (day: number, hour: number, minute = 0) => new Date(2026, 0, day, hour, minute);

const open = (plan: Partial<PlanUsage> | null) =>
  render(
    <UsageMeter
      plan={
        plan && { used: 0.62, resetsAt: at(5, 14, 10).toISOString(), isReached: false, ...plan }
      }
    />,
  ).container;

beforeEach(() => {
  vi.useFakeTimers({ now: at(5, 12) });
});
afterEach(() => {
  vi.useRealTimers();
});

it('shows the share that is used, in words and as a bar', () => {
  expect(open({}).textContent).toBe('62% · resets 14:10');
  const bar = screen.getByRole('img', { name: 'Plan usage 62 percent' });
  expect(bar.firstElementChild?.getAttribute('style')).toBe('width: 62%;');
});

it('says the day when the reset is not today', () => {
  expect(open({ resetsAt: at(8, 9).toISOString() }).textContent).toBe('62% · resets 8 Jan, 09:00');
});

it('invents no share when nobody said one', () => {
  expect(open({ used: null, isReached: true }).textContent).toBe('Usage limit, resets 14:10');
  expect(screen.queryByRole('img')).toBeNull();
  expect(open({ used: null }).textContent).toBe('');
  expect(open(null).textContent).toBe('');
});

it('is gone once the limit has reset', () => {
  const meter = open({ used: 1, isReached: true });
  act(() => {
    vi.advanceTimersByTime(129 * 60_000);
  });
  expect(meter.textContent).toBe('100% · resets 14:10');
  act(() => {
    vi.advanceTimersByTime(60_000);
  });
  expect(meter.textContent).toBe('');
});
