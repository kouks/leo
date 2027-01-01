import type { JobDiff, Spec } from '@leo/core/api';
import type { Ask } from '@leo/core/ask';

import { activityOf, on, type Tale } from './activityFixture';
import { countOf, fileOf, PASSED } from './changesFixture';

/** A change that waits for the owner's approval, for stories and tests. */

export const THEME_ASK: Ask = {
  kind: 'question',
  prompt: 'A sensitive change is ready',
  reason: 'It touches sign-in and adds a dependency.',
  choices: [
    { id: 'approve', label: 'Approve and open PR' },
    { id: 'changes', label: 'Send back', needsNote: true },
  ],
};

const SPEC: Spec = [
  {
    kind: 'text',
    text: 'Let people choose a light, dark or system theme, and remember it across devices.',
  },
  {
    kind: 'points',
    points: [
      'Theme picker in Settings',
      'Stored on the account, mirrored in the session cookie',
      'No flash of the wrong theme on load',
    ],
  },
];

export const THEME_DIFF: JobDiff = {
  files: [
    fileOf('src/auth/session.ts', 41, [
      ' export function writeSession(res, user) {',
      '   setCookie(res, "sid", user.sid)',
      '+  setCookie(res, "theme", user.theme)',
      ' }',
    ]),
    fileOf('package.json', 18, [
      '     "clsx": "2.1.1",',
      '+    "color-scheme-utils": "2.1.0",',
      '     "zod": "3.23.8"',
    ]),
    fileOf('src/settings/theme.tsx', 7, [
      '-export function ThemePicker() {}',
      '+export function ThemePicker() {',
      '+  const [theme, setTheme] = useTheme()',
      '+  return <Segmented value={theme} onChange={setTheme} />',
      '+}',
    ]),
  ],
  isCut: false,
};

export const THEME_WORK = { job: { id: '14', commit: 'f00d' }, spec: SPEC, checks: PASSED };

const TALES: readonly Tale[] = [
  {
    run: ['spec', 1],
    said: [['Read the ticket']],
    end: ['Done', { ...on('ok', 'build', 'From the ticket'), spec: SPEC }],
  },
  {
    run: ['build', 1],
    said: [
      ['Edited', 'src/settings/theme.tsx'],
      ['Edited', 'src/auth/session.ts'],
    ],
    end: ['Done', { ...on('ok', 'checks'), changes: countOf(THEME_DIFF) }],
  },
  {
    run: ['checks', 1],
    said: [
      ['Running', 'npm test'],
      ['Running', 'npm run lint'],
      ['Running', 'npm run typecheck'],
    ],
    end: ['Passed', { ...on('pass', 'review'), checks: PASSED }],
  },
  {
    run: ['review', 1],
    said: [['Read the changes of 3 files']],
    end: ['Done', on('ok', 'evaluate', 'Does what the spec asks for')],
  },
  {
    run: ['evaluate', 1],
    end: ['Sensitive', on('sensitive', 'your_review', 'Touches sign-in and adds a dependency')],
  },
];

/** What the job did until it asked its owner. */
export const THEME_WAITING = activityOf([
  ...TALES,
  { run: ['your_review', 1], said: [[THEME_ASK.prompt]] },
]);

/** The same job once it was approved, to its end. */
export const THEME_DONE = activityOf([
  ...TALES,
  {
    run: ['your_review', 1],
    said: [[THEME_ASK.prompt], ['You: Approve and open PR']],
    end: ['Approved', on('approve', 'open_pr')],
  },
  { run: ['open_pr', 1], end: ['Done', on('ok', 'watch_ci')] },
  { run: ['watch_ci', 1], end: ['Passed', on('pass', null)] },
  'Done',
]);
