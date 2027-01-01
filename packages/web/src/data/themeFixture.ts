import type { JobDiff, Spec } from '@leo/core/api';
import type { Ask } from '@leo/core/ask';

import { fileOf, PASSED } from './changesFixture';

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
