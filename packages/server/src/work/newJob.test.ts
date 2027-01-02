import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { JobTemplate } from '@leo/core/job';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { openLeo, readTemplate } from '../leo';
import { choicesIn, localInputs, NEW_JOB, NEW_LOCAL_JOB, sourceOf } from './newJob';

let folder = '';
beforeAll(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  mkdirSync(path.join(folder, 'acme/.git'), { recursive: true });
});
afterAll(() => {
  rmSync(folder, { recursive: true });
});

/** The template as a job has it. */
const template = (): JobTemplate => {
  const { inputs, steps, ...rest } = readTemplate('implement-feature');
  const { resolveStep } = openLeo(':memory:').steps;
  const resolved = Object.entries(steps).map(([key, { use, next }]) => [
    key,
    { use: resolveStep(use), next },
  ]);
  return { ...rest, inputs, steps: Object.fromEntries(resolved) as JobTemplate['steps'] };
};

const job = (changes: Readonly<Record<string, unknown>> = {}) => ({
  template: 'implement-feature',
  repository: path.join(folder, 'acme'),
  name: 'CSV export',
  task: 'Export it',
  ...changes,
});

describe('a job from a folder', () => {
  it('is taken when it says what to do, and where', () => {
    expect(NEW_LOCAL_JOB.parse(job({ name: ' CSV export ' }))).toEqual(job());
  });

  it.each([
    ['an unknown template', { template: '../secrets' }, 'No such template'],
    ['a relative path', { repository: 'acme' }, 'Expected a full path'],
    ['a folder that is no repository', { repository: '/' }, 'There is no git repository there'],
    ['an address', { repository: 'https://example.com/acme' }, 'Expected a full path'],
    ['no name', { name: ' ' }, 'Too small'],
    ['no task', { task: '\n' }, 'Too small'],
    ['a book', { task: 'a'.repeat(100_001) }, 'Too big'],
    ['anything else', { command: 'ls' }, 'Unrecognized key'],
  ])('is refused with %s', (_name, changes, problem) => {
    expect(NEW_LOCAL_JOB.safeParse(job(changes)).error?.message).toContain(problem);
  });

  it('gets a clone with its task in a file', () => {
    expect(
      sourceOf({ id: '3', template: template(), inputs: localInputs(job()), options: {} }),
    ).toEqual({
      jobId: '3',
      name: 'CSV export',
      repository: path.join(folder, 'acme'),
      inputs: { 'ticket.md': 'Export it' },
    });
  });
});

it('numbers the files of an input that takes many', () => {
  const page = { ref: 'page', title: 'Page' };
  const docs = [{ ...page, markdown: 'one' }, page, { ...page, markdown: 'three' }];
  const repo = [{ ref: '/acme', title: 'acme' }];
  const about = { id: '3', template: template(), options: {} };
  expect(sourceOf({ ...about, inputs: { docs, repo } })).toMatchObject({
    name: 'acme',
    inputs: { 'docs-1.md': 'one', 'docs-3.md': 'three' },
  });
  const one = sourceOf({ ...about, inputs: { docs: docs.slice(0, 1), repo } });
  expect(one.inputs).toEqual({ 'docs-1.md': 'one' });
  expect(() => sourceOf({ ...about, inputs: { docs } })).toThrow('Job 3 has no repository');
});

describe('what the owner chooses for a job', () => {
  const given = { template: 'implement-feature', inputs: {} };
  const plain = readTemplate('implement-feature');

  it('is nothing unless they say so', () => {
    const choices = choicesIn(NEW_JOB.parse({ ...given, notes: ' ', draftPr: false }), plain);
    expect(choices).toEqual({ template: plain, options: {} });
  });

  it('is kept with the job, and its rounds go in its own copy of the template', () => {
    const chosen = { baseBranch: 'next', maxRounds: 5, notes: 'Be quick', draftPr: true };
    const all = NEW_JOB.parse({ ...given, ...chosen, approveSpec: true });
    const { template, options } = choicesIn(all, plain);
    expect(options).toEqual({
      baseBranch: 'next',
      notes: 'Be quick',
      approve: ['spec'],
      draftPr: true,
    });
    expect(template).toEqual({ ...plain, limits: { ...plain.limits, max_rounds: 5 } });
  });

  it('reaches the clone: the base it starts from, and the notes as a file', () => {
    const options = { baseBranch: 'next', notes: 'Be quick' };
    const about = { id: '3', template: template(), inputs: localInputs(job()), options };
    expect(sourceOf(about)).toMatchObject({
      baseBranch: 'next',
      inputs: { 'notes.md': '# Notes from the owner\n\nBe quick\n', 'ticket.md': 'Export it' },
    });
  });
});

it.each([
  ['a template that is not there', { template: 'nope', inputs: {} }, 'No such template'],
  ['a reference that is empty', { inputs: { ticket: [' '] } }, 'Too small'],
  ['one that is no list', { inputs: { ticket: 'LIN-482' } }, 'expected array'],
  ['a base that is a pattern', { inputs: {}, baseBranch: 'feat/*' }, 'no name for a branch'],
  ['a base outside the branches', { inputs: {}, baseBranch: '../tags/v1' }, 'no name for a branch'],
  ['more rounds than that', { inputs: {}, maxRounds: 11 }, 'Expected 1 to 10'],
  ['more than anyone needs', { inputs: { docs: Array(21).fill('page-1') } }, 'Too big'],
])('takes no job with %s', (_name, changes, problem) => {
  const { error } = NEW_JOB.safeParse({ template: 'implement-feature', ...changes });
  expect(error?.message).toContain(problem);
});
