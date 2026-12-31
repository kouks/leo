import { describe, expect, it } from 'vitest';

import { assertNever, invariant, must } from './assert';

describe('must', () => {
  it.each([0, '', false, 'spec'])('returns %j unchanged', (value) => {
    expect(must(value, 'missing')).toBe(value);
  });

  it.each([null, undefined])('throws the message for %s', (value) => {
    expect(() => must(value, 'no such step')).toThrow('no such step');
  });
});

describe('invariant', () => {
  it('passes a true condition', () => {
    expect(() => {
      invariant(1 + 1 === 2, 'unreachable');
    }).not.toThrow();
  });

  it('throws the message for a false condition', () => {
    expect(() => {
      invariant(false, 'the round count is negative');
    }).toThrow('the round count is negative');
  });
});

describe('assertNever', () => {
  it('names the value it was given', () => {
    const value: unknown = { type: 'mystery' };
    expect(() => assertNever(value as never)).toThrow('Unexpected value: {"type":"mystery"}');
  });
});
