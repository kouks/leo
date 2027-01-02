import { must } from '@leo/core/assert';
import type { FakeScript } from '@leo/core/fakeExecutors';
import type { Job } from '@leo/core/job';
import type { JobEvent } from '@leo/core/jobEvent';

type WithoutId<Event> = Event extends JobEvent ? Omit<Event, 'jobId'> : never;

/** A made-up job. */
export type FakeJob = {
  readonly source: string;
  readonly name: string;
  /** `acme/web` by default. */
  readonly repository?: string;
  /** How long ago it started. */
  readonly minutesAgo: number;
  readonly script?: FakeScript;
  /** What its agents read and edit. */
  readonly files: readonly [string, ...string[]];
  /** The spec, and why each other step sends the job back, by the step's key. */
  readonly notes: Readonly<Record<string, string>>;
  /** Where it is when Leo starts. Without it, the job has gone as far as it can. */
  readonly at?: { readonly step: string; readonly round: number };
  /** What happened to it there. Without it, the job moves on from there. */
  readonly then?: WithoutId<Extract<JobEvent, { readonly type: 'paused' | 'stopped' | 'failed' }>>;
};

const HOUR = 60;

/** The one that started first comes first. */
export const CAST: readonly FakeJob[] = [
  {
    source: 'LIN-431',
    name: 'Email digest',
    minutesAgo: 29 * HOUR,
    files: ['src/email/digest.ts'],
    notes: {
      spec: 'Send a weekly summary by email.\n- Mondays at 8:00\n- One link to turn it off',
    },
  },
  {
    source: 'LIN-436',
    name: 'Team invites',
    minutesAgo: 26 * HOUR,
    files: ['src/teams/invite.ts'],
    notes: { spec: 'Invite a person to a team by email.\n- Links last 7 days' },
    at: { step: 'build', round: 1 },
    then: { type: 'failed', reason: 'The agent’s container ran out of memory' },
  },
  {
    source: 'LIN-438',
    name: 'Avatar upload',
    minutesAgo: 8 * HOUR,
    files: ['src/profile/avatar.tsx'],
    notes: { spec: 'Let people upload a picture.\n- Square crop\n- 2 MB at most' },
    at: { step: 'review', round: 1 },
    then: { type: 'stopped' },
  },
  {
    source: 'LIN-444',
    name: 'Date filter',
    repository: 'acme/api',
    minutesAgo: 5 * HOUR,
    script: { review: ['changes'] },
    files: ['src/table/dateFilter.ts'],
    notes: {
      spec: 'Filter the table by a range of dates.\n- Both ends included',
      review: 'The range leaves out its last day',
    },
  },
  {
    source: 'LIN-440',
    name: 'Invoice PDF footer',
    minutesAgo: 58,
    script: { watch_ci: ['fail'] },
    files: ['src/pdf/footer.ts', 'test/footer.test.ts'],
    notes: {
      spec: 'Show the company registration number in the invoice PDF footer.\n- Read it from organization settings\n- Leave the footer unchanged when it is empty',
      watch_ci: 'The lint job failed',
    },
    at: { step: 'watch_ci', round: 1 },
  },
  {
    source: 'LIN-455',
    name: 'Dark mode settings',
    minutesAgo: 52,
    script: { evaluate: ['sensitive'], your_review: [null] },
    files: ['src/auth/session.ts', 'src/settings/theme.tsx'],
    notes: {
      spec: 'Let people choose a light, dark or system theme, and remember it across devices.\n- Theme picker in Settings\n- Stored on the account, mirrored in the session cookie\n- No flash of the wrong theme on load',
    },
  },
  {
    source: 'LIN-463',
    name: 'Password reset',
    minutesAgo: 46,
    files: ['src/auth/reset.ts'],
    notes: { spec: 'Reset a password by email.\n- Links last 1 hour' },
    at: { step: 'build', round: 1 },
    then: { type: 'paused', reason: 'owner' },
  },
  {
    source: 'LIN-471',
    name: 'Login rate limit',
    minutesAgo: 42,
    script: { review: ['changes'], checks: ['pass', 'fail'] },
    files: ['src/auth/limiter.ts', 'src/routes/login.ts', 'test/limiter.test.ts'],
    notes: {
      spec: 'Limit sign-in attempts to 5 per 15 minutes, counted per account and per IP address.\n- Sliding window, stored in Redis\n- Respond with 429 and a Retry-After header\n- Sign-up and password reset are unchanged',
      review: 'The limiter also counts successful logins',
      checks: '1 of 212 tests failed',
    },
    at: { step: 'build', round: 3 },
  },
  {
    source: 'LIN-490',
    name: 'Search bug',
    repository: 'acme/api',
    minutesAgo: 22,
    files: ['src/search/tokenize.ts', 'test/tokenize.test.ts'],
    notes: {
      spec: 'Search drops results when the query has a trailing space or mixed case.\n- Trim and lowercase before tokenizing\n- Keep quoted phrases intact\n- Regression tests for both cases',
    },
    at: { step: 'review', round: 1 },
  },
  {
    source: 'LIN-494',
    name: 'Slug collisions',
    minutesAgo: 12,
    script: { build: [null] },
    files: ['src/posts/slug.ts', 'test/slug.test.ts'],
    notes: { spec: 'Two posts with one title get one address.\n- Number the second one' },
  },
  {
    source: 'LIN-482',
    name: 'CSV export',
    minutesAgo: 3,
    script: { spec: [null] },
    files: ['src/export/csv.ts', 'src/table/columns.ts'],
    notes: {},
    at: { step: 'spec', round: 1 },
  },
];

export const castOf = ({ inputs }: Job): FakeJob => {
  const ref = inputs['ticket']?.[0]?.ref;
  return must(
    CAST.find(({ source }) => source === ref),
    `No fake job is about ${ref}`,
  );
};
