import { describe, expect, it } from 'vitest';

import { invariant } from './assert';
import { loadTemplate } from './loadTemplate';

const TEXT = `
name: small-loop
title: A small loop
inputs:
  ticket: { type: linear.ticket, required: true }
  docs: { type: notion.page, many: true }
limits: { max_rounds: 3, step_timeout_min: 30 }
steps:
  build: { use: build, next: { ok: checks } }
  checks: { use: checks@r7, next: { pass: done, fail: build } }
`;

const change = (from: string, to: string) => {
  invariant(TEXT.includes(from), `Nothing to change: ${from}`);
  return TEXT.replace(from, to);
};

describe('loadTemplate', () => {
  it('reads a template', () => {
    expect(loadTemplate(TEXT)).toEqual({
      name: 'small-loop',
      title: 'A small loop',
      inputs: {
        ticket: { type: 'linear.ticket', required: true },
        docs: { type: 'notion.page', many: true },
      },
      limits: { max_rounds: 3, step_timeout_min: 30 },
      steps: {
        build: { use: { id: 'build', tag: 'latest' }, next: { ok: 'checks' } },
        checks: { use: { id: 'checks', tag: 'r7' }, next: { pass: 'done', fail: 'build' } },
      },
    });
  });

  it('keeps the steps in the order they are written', () => {
    const text = change('steps:', 'steps:\n  zebra: { use: zebra, next: {} }');
    expect(Object.keys(loadTemplate(text).steps)).toEqual(['zebra', 'build', 'checks']);
  });

  it.each([
    ['a name that is not a slug', change('small-loop', 'Small loop'), 'at name'],
    ['no title', change('title: A small loop', ''), 'at title'],
    ['an unknown key', change('title:', 'titel:'), '"titel"'],
    ['an input with no type', change('type: notion.page, ', ''), 'at inputs.docs.type'],
    ['an input named like a path', change('docs:', '../docs:'), 'at inputs["../docs"]'],
    ['zero rounds', change('max_rounds: 3', 'max_rounds: 0'), 'at limits.max_rounds'],
    ['half a round', change('max_rounds: 3', 'max_rounds: 1.5'), 'at limits.max_rounds'],
    ['a negative timeout', change('min: 30', 'min: -1'), 'at limits.step_timeout_min'],
    ['a timeout of weeks', change('min: 30', 'min: 20000'), 'at limits.step_timeout_min'],
    ['no steps', `${TEXT.split('steps:')[0] ?? ''}steps: {}`, 'at steps'],
    ['a step ref with no tag after the @', change('checks@r7', 'checks@'), 'at steps.checks.use'],
    ['a step called done', change('  checks:', '  done:'), 'not `done`'],
    ['a step called by a number', change('  checks:', '  1:'), 'Expected a key like'],
    ['an outcome that leads to nothing', change('ok: checks', 'ok:'), 'at steps.build.next.ok'],
  ])('refuses %s', (_name, text, field) => {
    expect(() => loadTemplate(text)).toThrow(field);
  });
});
