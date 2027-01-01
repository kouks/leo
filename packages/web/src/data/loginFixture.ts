import type { JobDiff, Spec } from '@leo/core/api';

import { partsOf } from '@/jobs/activityParts';

import { activityOf, on, type Tale } from './activityFixture';
import { countOf, FAILED, fileOf, PASSED } from './changesFixture';

/** A job with all that its runs made, for stories and tests: its checks sent it back once. */

const SPEC: Spec = [
  {
    kind: 'text',
    text: 'Limit sign-in attempts to 5 per 15 minutes, counted per account and per IP address.',
  },
  {
    kind: 'points',
    points: [
      'Sliding window, stored in Redis',
      'Respond with 429 and a `Retry-After` header',
      'Sign-up and password reset are unchanged',
    ],
  },
];

const FIRST: JobDiff = {
  files: [
    fileOf('src/auth/limiter.ts', 1, [
      '+export async function hit(key: string) {',
      '+  const n = await redis.incr(key)',
      '+  if (n === 1) await redis.expire(key, WINDOW)',
      '+  return n <= LIMIT',
      '+}',
    ]),
    fileOf('src/routes/login.ts', 22, [
      ' router.post("/login", async (req, res) => {',
      '+  if (!(await hit(keyFor(req)))) return tooMany(res)',
      '   const user = await verify(req.body)',
    ]),
    fileOf('test/limiter.test.ts', 1, [
      '+it("resets after window", async () => {',
      '+  await advance(WINDOW)',
      '+})',
    ]),
  ],
  isCut: false,
};

const SECOND: JobDiff = {
  files: [
    fileOf('src/auth/limiter.ts', 2, [
      '   const n = await redis.incr(key)',
      '-  if (n === 1) await redis.expire(key, WINDOW)',
      '+  if (n === 1) await redis.pexpire(key, WINDOW_MS)',
      '+  if ((await redis.pttl(key)) < 0) await redis.pexpire(key, WINDOW_MS)',
      '   return n <= LIMIT',
    ]),
    fileOf('test/limiter.test.ts', 1, [
      ' it("resets after window", async () => {',
      '-  await advance(WINDOW)',
      '+  await advance(WINDOW_MS)',
      '+  expect(await hit("a")).toBe(true)',
      ' })',
    ]),
  ],
  isCut: false,
};

export const LOGIN_SPEC_RUN: Tale = {
  run: ['spec', 1],
  said: [['Read the ticket and 2 pages']],
  end: ['Done', { ...on('ok', 'build'), note: 'From the ticket and 2 pages', spec: SPEC }],
};

const buildRun = (round: number, diff: JobDiff): Tale => ({
  run: ['build', round],
  said: [
    ['Edited', 'src/auth/limiter.ts'],
    ['Running', 'npm test -- limiter'],
  ],
  end: ['Done', { ...on('ok', 'checks'), changes: countOf(diff) }],
});

const COMMANDS: Tale['said'] = [
  ['Running', 'npm test'],
  ['Running', 'npm run lint'],
  ['Running', 'npm run typecheck'],
];

const TALES: readonly Tale[] = [
  LOGIN_SPEC_RUN,
  buildRun(1, FIRST),
  {
    run: ['checks', 1],
    said: COMMANDS,
    end: [
      'Failed',
      {
        ...{ outcome: 'fail', to: 'build', isBack: true },
        ...{ note: '1 of 212 tests failed', checks: [...FAILED, ...PASSED.slice(2)] },
      },
    ],
  },
  buildRun(2, SECOND),
  {
    run: ['checks', 2],
    said: COMMANDS,
    end: ['Passed', { ...on('pass', 'review'), checks: PASSED }],
  },
  {
    run: ['review', 1],
    said: [
      ['Read the changes of 3 files'],
      ['Read', 'src/auth/limiter.ts'],
      ['You: Check that a successful sign-in does not count as an attempt'],
    ],
  },
];

/** All that the job did, and what happened to it since. */
export const loginActivity = (...since: readonly string[]) => activityOf([...TALES, ...since]);

export const LOGIN = loginActivity();

/** Its runs, newest first. */
const [, , build2, checks1, build1, spec] = partsOf(LOGIN).filter((part) => 'lines' in part);

/** The runs that are open in the story, besides the one at work. */
export const LOGIN_OPENED = {
  [build2?.id ?? 0]: true,
  [checks1?.id ?? 0]: true,
  [spec?.id ?? 0]: true,
};

export const LOGIN_DIFFS = {
  [build1?.ending?.seq ?? 0]: FIRST,
  [build2?.ending?.seq ?? 0]: SECOND,
};

/** What the owner said last, which no agent has read yet. */
export const LOGIN_UNREAD = LOGIN.slice(0, 1).map(({ seq }) => seq);
