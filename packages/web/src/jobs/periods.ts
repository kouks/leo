const DAY_MS = 24 * 60 * 60_000;

/** When each period that ends now began. */
const STARTS = {
  today: (now: number) => new Date(now).setHours(0, 0, 0, 0),
  '7d': (now: number) => now - 7 * DAY_MS,
  '30d': (now: number) => now - 30 * DAY_MS,
} as const;

export type Period = keyof typeof STARTS;

export const isIn = (period: Period, at: string, now: number): boolean =>
  Date.parse(at) >= STARTS[period](now);
