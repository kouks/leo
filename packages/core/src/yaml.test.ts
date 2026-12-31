import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { readYaml } from './yaml';

/** Nine lists of nine references each, seven deep: 9^8 items once expanded. */
const BOMB = ['a: &a [x, x, x, x, x, x, x, x, x]']
  .concat(
    ['ab', 'bc', 'cd', 'de', 'ef', 'fg', 'gh'].map(
      ([from, to]) => `${to}: &${to} [${Array(9).fill(`*${from}`).join(', ')}]`,
    ),
  )
  .join('\n');

describe('readYaml', () => {
  it('returns what the schema makes of the text', () => {
    expect(readYaml('a: [1, off]', z.object({ a: z.array(z.unknown()) }))).toEqual({
      a: [1, 'off'],
    });
  });

  it('names every field that is wrong', () => {
    const schema = z.strictObject({ a: z.string(), b: z.object({ c: z.string() }) });
    expect(() => readYaml('{ a: 1, b: { c: 2 } }', schema)).toThrow(/at a\n[^]*at b\.c/);
  });

  it.each([
    ['a custom tag', 'a: !shell rm', 'Unresolved tag'],
    ['a JavaScript tag', 'a: !!js/function "() => 1"', 'Unresolved tag'],
    ['a binary tag', 'a: !!binary aGk=', 'Unresolved tag'],
    ['a repeated key', 'a: 1\na: 2', 'Map keys must be unique at line 2'],
    ['a second document', 'a: 1\n---\na: 2', 'multiple documents'],
    ['broken YAML', 'a: [1', 'at line 1'],
    ['references that explode', BOMB, 'Excessive alias count'],
  ])('refuses %s', (_name, text, message) => {
    expect(() => readYaml(text, z.unknown())).toThrow(message);
  });
});
