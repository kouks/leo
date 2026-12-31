import type { FakeScript } from './fakeExecutors';

/** Runs of `implement-feature` worth watching, by the name `leo run --fake` takes. */
export const FAKE_SCENARIOS = {
  /** Every step once, the owner's review included. */
  happy: { evaluate: ['sensitive'], your_review: ['approve'] },
  'checks-fail': { checks: ['fail'] },
  'review-changes': { review: ['changes'] },
  'round-limit': { checks: ['fail', 'fail', 'fail'] },
  /** Stops at the owner's review. */
  sensitive: { evaluate: ['sensitive'], your_review: [null] },
  'ci-fail': { watch_ci: ['fail'] },
} as const satisfies Readonly<Record<string, FakeScript>>;

export type FakeScenario = keyof typeof FAKE_SCENARIOS;
