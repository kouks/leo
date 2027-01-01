import { parseArgs } from 'node:util';

import { type FakeScenario, FAKE_SCENARIOS } from '@leo/core/fakeScenarios';

export const RUN_USAGE = 'leo run <template> --fake <scenario> [--db <path>]';

export type RunArgs = {
  readonly template: string;
  readonly scenario: FakeScenario;
  /** Where the database is, or `:memory:`. */
  readonly db: string;
};

const pick = <T extends string>(kind: string, value: string, valid: readonly T[]): T => {
  const found = valid.find((name) => name === value);
  if (found === undefined) {
    throw new Error(`There is no ${kind} "${value}". Pick one of: ${valid.join(', ')}`);
  }
  return found;
};

/** Reads `<template> --fake <scenario>`. Throws with what to type instead. */
export const readRunArgs = (args: readonly string[], templates: readonly string[]): RunArgs => {
  const { positionals, values } = parseArgs({
    args: [...args],
    allowPositionals: true,
    options: { fake: { type: 'string' }, db: { type: 'string', default: ':memory:' } },
  });
  const [template, ...rest] = positionals;
  const scenarios = Object.keys(FAKE_SCENARIOS) as FakeScenario[];
  if (template === undefined || rest.length > 0 || values.fake === undefined) {
    throw new Error(`Usage: ${RUN_USAGE}\nScenarios: ${scenarios.join(', ')}`);
  }
  return {
    template: pick('template', template, templates),
    scenario: pick('scenario', values.fake, scenarios),
    db: values.db,
  };
};
