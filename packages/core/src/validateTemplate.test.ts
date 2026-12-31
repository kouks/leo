import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { openDatabase } from './database';
import { loadTemplate } from './loadTemplate';
import { createStepLibrary, seedSteps } from './stepLibrary';
import type { Template, TemplateStep } from './template';
import { validateTemplate } from './validateTemplate';

const ROOT = path.join(import.meta.dirname, '../../..');

const library = createStepLibrary(openDatabase(':memory:'));
seedSteps(library, path.join(ROOT, 'steps'));

const BUILT_IN = loadTemplate(
  readFileSync(path.join(ROOT, 'templates/implement-feature.yaml'), 'utf8'),
);

const validate = (
  template: Template,
  enabledInputTypes = ['linear.ticket', 'notion.page', 'github.repository'],
) => validateTemplate(template, { resolveStep: library.resolveStep, enabledInputTypes });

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

  it('reports an input type no enabled integration provides', () => {
    expect(validate(BUILT_IN, ['linear.ticket', 'github.repository'])).toEqual([
      { field: 'inputs.docs.type', message: 'No enabled integration provides "notion.page"' },
    ]);
  });

  it('reports every problem at once', () => {
    const template = withSteps({
      spec: { use: latest('specs'), next: { ok: 'nowhere' } },
    });
    expect(validate(template, []).map(({ field }) => field)).toEqual([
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
