import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { z } from 'zod';

import { invariant } from './assert';
import type { Step } from './step';
import { readYaml, SLUG, TEXT } from './yaml';

const BASE = {
  id: SLUG,
  name: TEXT,
  outcomes: z
    .array(TEXT)
    .min(1)
    .refine((outcomes) => new Set(outcomes).size === outcomes.length, 'Duplicate outcome'),
};

const AGENT = z.strictObject({
  ...BASE,
  type: z.literal('agent'),
  model: TEXT,
  instructions: z.union(
    [z.strictObject({ prompt: TEXT }), z.strictObject({ skill: TEXT })],
    'Expected either `prompt` or `skill`',
  ),
  access: z.strictObject({
    integrations: z.record(z.string(), z.enum(['off', 'read', 'read-write'])),
    mcpServers: z.record(z.string(), z.record(z.string(), z.unknown())),
    commands: z.array(TEXT),
  }),
});

const SCRIPT = z
  .strictObject({
    ...BASE,
    type: z.literal('script'),
    commands: z
      .array(z.strictObject({ name: TEXT, run: TEXT }))
      .min(1)
      .refine((all) => new Set(all.map(({ name }) => name)).size === all.length, 'Duplicate name'),
    exitCodes: z.record(z.string().regex(/^\d+$/), TEXT).exactOptional(),
  })
  .refine(
    ({ exitCodes = {}, outcomes }) => Object.values(exitCodes).every((o) => outcomes.includes(o)),
    { path: ['exitCodes'], error: 'Expected only outcomes the step declares' },
  );

const RULE = { enabled: z.boolean() };
const PATH_RULE = z.strictObject({ ...RULE, globs: z.array(TEXT) });

const GATE = z.strictObject({
  ...BASE,
  type: z.literal('gate'),
  rules: z.strictObject({
    sensitivePaths: PATH_RULE,
    migrations: PATH_RULE,
    ciWorkflows: PATH_RULE,
    dependencies: z.strictObject(RULE),
    removedTests: z.strictObject(RULE),
    diffSize: z.strictObject({ ...RULE, maxLines: z.int().positive() }),
  }),
  secondOpinion: z.boolean(),
});

const ACTION = z.strictObject({
  ...BASE,
  type: z.literal('action'),
  integration: TEXT,
  action: TEXT,
  parameters: z.record(z.string(), z.unknown()),
});

const HUMAN = z.strictObject({ ...BASE, type: z.literal('human'), prompt: TEXT });

/** `step.ts` says what a step is. This only checks that outside data is one. */
const STEP: z.ZodType<Step> = z.discriminatedUnion('type', [AGENT, SCRIPT, GATE, ACTION, HUMAN]);

export const loadStep = (text: string): Step => readYaml(text, STEP);

const loadFile = (file: string): Step => {
  try {
    const step = loadStep(readFileSync(file, 'utf8'));
    // Also keeps ids unique within a folder.
    invariant(
      step.id === path.basename(file, '.yaml'),
      `The id is "${step.id}", not the file name`,
    );
    return step;
  } catch (error) {
    throw new Error(`${file}: ${(error as Error).message}`, { cause: error });
  }
};

/** Every `.yaml` file in a folder, by name. */
export const loadSteps = (dir: string): readonly Step[] =>
  readdirSync(dir)
    .filter((file) => file.endsWith('.yaml'))
    .sort()
    .map((file) => loadFile(path.join(dir, file)));
