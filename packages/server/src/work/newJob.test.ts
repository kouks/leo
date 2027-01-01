import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { inputsFor, NEW_JOB, sourceOf } from './newJob';

let folder = '';
beforeAll(() => {
  folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  mkdirSync(path.join(folder, 'acme/.git'), { recursive: true });
});
afterAll(() => {
  rmSync(folder, { recursive: true });
});

const job = (changes: Readonly<Record<string, unknown>> = {}) => ({
  template: 'implement-feature',
  repository: path.join(folder, 'acme'),
  name: 'CSV export',
  task: 'Export it',
  ...changes,
});

describe('a new job', () => {
  it('is taken when it says what to do, and where', () => {
    expect(NEW_JOB.parse(job({ name: ' CSV export ' }))).toEqual(job());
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
    expect(NEW_JOB.safeParse(job(changes)).error?.message).toContain(problem);
  });

  it('gets a clone with its task in a file', () => {
    const inputs = inputsFor(job());
    expect(sourceOf({ id: '3', inputs })).toEqual({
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
  expect(sourceOf({ id: '3', inputs: { docs, repo } })).toMatchObject({
    name: '',
    inputs: { 'docs-1.md': 'one', 'docs-3.md': 'three' },
  });
  expect(() => sourceOf({ id: '3', inputs: { docs } })).toThrow('Job 3 has no repository');
});
