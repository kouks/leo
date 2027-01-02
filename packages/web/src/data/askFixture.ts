import type { Ask, InboxItem } from '@leo/core/ask';

/** What jobs ask, for stories and tests. */

export const QUESTION: Ask = {
  kind: 'question',
  prompt: 'Should the export include archived rows?',
  reason: 'The ticket says “all rows”. Archived rows are hidden in the app today.',
  choices: [
    { id: 'active', label: 'Active rows only' },
    { id: 'all', label: 'Include archived' },
  ],
  takesText: true,
};

export const PERMISSION: Ask = {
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
};

/** What a step for the owner asks. */
export const APPROVAL: Ask = {
  kind: 'question',
  prompt: 'Approve this change?',
  choices: [
    { id: 'approve', label: 'Approve' },
    { id: 'changes', label: 'Send back to Build', needsNote: true },
  ],
};

/** What a job asks between two steps, when the owner wants to see its spec first. */
export const PLAN: Ask = {
  kind: 'plan',
  prompt: 'Approve the spec?',
  choices: [
    { id: 'approve', label: 'Approve' },
    { id: 'changes', label: 'Send back to Spec', needsNote: true },
  ],
};

/** An ask of the job that `jobOf()` makes. */
export const itemOf = (ask: Ask = QUESTION): InboxItem => ({
  id: '20',
  jobId: '14',
  step: 'build',
  raisedAt: '2026-01-05T12:38:00.000Z',
  ask,
});
