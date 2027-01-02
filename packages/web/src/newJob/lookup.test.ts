import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import type { Attempt } from '@/data/api';

import { createLookup } from './lookup';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

/** A lookup whose answers arrive when the test says so. */
const open = () => {
  const lookup = createLookup();
  const asked: string[] = [];
  const got: string[] = [];
  const arrive: Record<string, (answer: Attempt<string>) => void> = {};
  const look = (text: string, isUrgent = false) => {
    lookup.look<string>({
      ask: () => {
        asked.push(text);
        return new Promise((resolve) => {
          arrive[text] = resolve;
        });
      },
      onAnswer: ({ value }) => got.push(value ?? 'nothing'),
      isUrgent,
    });
  };
  const answer = async (text: string) => {
    arrive[text]?.({ value: text, problem: null });
    await vi.advanceTimersByTimeAsync(0);
  };
  return { look, answer, asked, got, forget: lookup.forget };
};

it('asks once the owner stops typing', () => {
  const { look, asked } = open();
  look('LIN-4');
  vi.advanceTimersByTime(299);
  look('LIN-48');
  vi.advanceTimersByTime(299);
  expect(asked).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(asked).toEqual(['LIN-48']);
});

it('asks at once when it is urgent', () => {
  const { look, asked } = open();
  look('', true);
  vi.advanceTimersByTime(0);
  expect(asked).toEqual(['']);
});

it('leaves out an answer that comes after the next question', async () => {
  const { look, answer, got } = open();
  look('LIN-4');
  vi.advanceTimersByTime(300);
  look('LIN-48');
  await answer('LIN-4');
  expect(got).toEqual([]);
  vi.advanceTimersByTime(300);
  await answer('LIN-48');
  expect(got).toEqual(['LIN-48']);
});

it('forgets what it was asked', async () => {
  const { look, answer, asked, got, forget } = open();
  look('LIN-4');
  forget();
  vi.advanceTimersByTime(300);
  expect(asked).toEqual([]);
  look('LIN-48');
  vi.advanceTimersByTime(300);
  forget();
  await answer('LIN-48');
  expect(got).toEqual([]);
});
