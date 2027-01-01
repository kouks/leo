import type { Answer, Ask } from '@leo/core/ask';

const ALLOWED: Readonly<Record<string, string>> = {
  once: 'Allowed once',
  always: 'Always allowed',
  deny: 'Denied',
};

/** What the owner just did, in a word. */
export const answeredWord = ({ kind }: Ask, answer: Answer): string =>
  (kind === 'permission' && 'choice' in answer ? ALLOWED[answer.choice] : undefined) ?? 'Answered';
