import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { openDatabase } from './database';
import { loadTemplate } from './loadTemplate';
import { createStepLibrary, seedSteps } from './stepLibrary';
import type { Template, TemplateStep } from './template';
import { type KnownInputTypes, validateTemplate } from './validateTemplate';

const ROOT = path.join(import.meta.dirname, '../../..');

const library = createStepLibrary(openDatabase(':memory:'));
seedSteps(library, path.join(ROOT, 'steps'));

const BUILT_IN = loadTemplate(
  readFileSync(path.join(ROOT, 'templates/implement-feature.yaml'), 'utf8'),
);

const INPUT_TYPES: KnownInputTypes = {
  'linear.ticket': { integration: 'Linear', isOn: true },
  'notion.page': { integration: 'Notion', isOn: true },
  'github.repository': { integration: 'GitHub', isOn: true },
};

const validate = (template: Template, inputTypes = INPUT_TYPES) =>
  validateTemplate(template, { resolveStep: library.resolveStep, inputTypes });

/** The built-in template with some of its steps replaced. */
const withSteps = (steps: Readonly<Record<string, TemplateStep>>): Template => ({
  ...BUILT_IN,
  steps: { ...BUILT_IN.steps, ...steps },
});

const latest = (id: string) => ({ id, tag: 'latest' });

describe('validateTemplate', () => {
  it('finds nothing wrong with the built-in template', () => {
    expect(validate(BUILT_IN)).toEqual([]);
    expect(Object.keys(BUILT_IN.steps)).toHaveLength(8);
  });

  it.each([
    [
      'an outcome that is not wired',
      { checks: { use: latest('checks'), next: { pass: 'review' } } },
      { field: 'steps.checks.next.fail', message: 'This outcome leads nowhere' },
    ],
    [
      'a wired outcome the step does not have',
      { spec: { use: latest('spec'), next: { ok: 'build', ask: 'build' } } },
      { field: 'steps.spec.next.ask', message: 'The step has no such outcome' },
    ],
    [
      'a target that is no step',
      { watch_ci: { use: latest('watch-ci'), next: { pass: 'done', fail: 'biuld' } } },
      { field: 'steps.watch_ci.next.fail', message: '"biuld" is neither a step nor `done`' },
    ],
    [
      'a step the library does not have',
      { spec: { use: latest('specs'), next: { ok: 'build' } } },
      { field: 'steps.spec.use', message: 'There is no step "specs"' },
    ],
    [
      'a revision the library does not have',
      { spec: { use: { id: 'spec', tag: 'r9' }, next: { ok: 'build' } } },
      { field: 'steps.spec.use', message: 'Step "spec" has no revision 9' },
    ],
    [
      'a step no path leads to',
      { extra: { use: latest('spec'), next: { ok: 'done' } } },
      { field: 'steps.extra', message: 'No path leads to this step' },
    ],
  ])('reports %s', (_name, steps, problem) => {
    expect(validate(withSteps(steps))).toEqual([problem]);
  });

  it('reports steps that only lead to each other as unreachable', () => {
    const template = withSteps({
      left: { use: latest('spec'), next: { ok: 'right' } },
      right: { use: latest('spec'), next: { ok: 'left' } },
    });
    expect(validate(template).map(({ field }) => field)).toEqual(['steps.left', 'steps.right']);
  });

  it('reports a required input whose integration is off, by the name of that', () => {
    const off = { integration: 'Linear', isOn: false };
    expect(validate(BUILT_IN, { ...INPUT_TYPES, 'linear.ticket': off })).toEqual([
      { field: 'inputs.ticket.type', message: 'Linear is switched off' },
    ]);
  });

  it('lets the integration of an input that is not required be off', () => {
    const off = { integration: 'Notion', isOn: false };
    expect(validate(BUILT_IN, { ...INPUT_TYPES, 'notion.page': off })).toEqual([]);
  });

  it('reports an input type that no integration provides, required or not', () => {
    const others = Object.entries(INPUT_TYPES).filter(([type]) => type !== 'notion.page');
    expect(validate(BUILT_IN, Object.fromEntries(others))).toEqual([
      { field: 'inputs.docs.type', message: 'No integration provides "notion.page"' },
    ]);
  });

  it('reports every problem at once', () => {
    const template = withSteps({
      spec: { use: latest('specs'), next: { ok: 'nowhere' } },
    });
    expect(validate(template, {}).map(({ field }) => field)).toEqual([
      'inputs.ticket.type',
      'inputs.docs.type',
      'inputs.repo.type',
      'steps.spec.use',
      'steps.spec.next.ok',
      ...Object.keys(BUILT_IN.steps)
        .slice(1)
        .map((key) => `steps.${key}`),
    ]);
  });
});
