import type { Ask } from '@leo/core/ask';

/** What the agents of the made-up jobs ask, by what the job is about. */
export const FAKE_ASKS: Readonly<Record<string, Ask>> = {
  'LIN-482': {
    kind: 'question',
    prompt: 'Should the export include archived rows?',
    reason: 'The ticket says “all rows”. Archived rows are hidden in the app today.',
    choices: [
      { id: 'active', label: 'Active rows only' },
      { id: 'all', label: 'Include archived' },
    ],
    takesText: true,
  },
  'LIN-494': {
    kind: 'permission',
    prompt: 'Run this command?',
    code: 'npm install --save-dev fast-check',
    reason: 'A property test would cover the edge cases',
    rule: 'npm install',
    choices: [
      { id: 'once', label: 'Allow once' },
      { id: 'always', label: 'Always allow npm install' },
      { id: 'deny', label: 'Deny' },
    ],
  },
};
