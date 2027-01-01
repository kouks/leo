import path from 'node:path';
import { parseArgs } from 'node:util';

export const START_USAGE = 'leo start <template> --repo <folder> --task <file>';

export type StartArgs = {
  readonly template: string;
  /** Full paths. */
  readonly repository: string;
  readonly task: string;
};

/** Reads `<template> --repo <folder> --task <file>`. Paths start at `cwd`. */
export const readStartArgs = (args: readonly string[], cwd: string): StartArgs => {
  const { positionals, values } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: { repo: { type: 'string' }, task: { type: 'string' } },
  });
  const [template, ...rest] = positionals;
  const { repo, task } = values;
  if (template === undefined || rest.length > 0 || repo === undefined || task === undefined) {
    throw new Error(`Usage: ${START_USAGE}`);
  }
  return { template, repository: path.resolve(cwd, repo), task: path.resolve(cwd, task) };
};
