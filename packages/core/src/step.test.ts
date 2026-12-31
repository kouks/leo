import { describe, expect, it } from 'vitest';

import { formatStepRef, parseStepRef } from './step';

describe('parseStepRef', () => {
  it.each([
    ['build', { id: 'build', tag: 'latest' }],
    ['build@latest', { id: 'build', tag: 'latest' }],
    ['your-review@r7', { id: 'your-review', tag: 'r7' }],
  ])('reads %s', (text, ref) => {
    expect(parseStepRef(text)).toEqual(ref);
  });

  it.each(['', '@', '@latest', 'build@', 'build@r7@latest', 'build @r7', 'build@ ', 'build\n'])(
    'refuses %j',
    (text) => {
      expect(() => parseStepRef(text)).toThrow(`Not a step reference: ${JSON.stringify(text)}`);
    },
  );
});

describe('formatStepRef', () => {
  it.each([
    ['build', 'build@latest'],
    ['build@latest', 'build@latest'],
    ['build@r7', 'build@r7'],
  ])('writes %s back as %s', (text, written) => {
    const ref = parseStepRef(text);
    expect(formatStepRef(ref)).toBe(written);
    expect(parseStepRef(formatStepRef(ref))).toEqual(ref);
  });
});
