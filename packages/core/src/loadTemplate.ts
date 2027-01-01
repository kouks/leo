import { z } from 'zod';

import { parseStepRef, STEP_REF } from './step';
import type { Template } from './template';
import { readYaml, SLUG, TEXT } from './yaml';

/** Never a plain number, which JavaScript would move to the front of the steps. */
const KEY = z.string().regex(/^[a-z][a-z0-9_]*$/);

const badKey = (message: string) => ({
  error: (issue: { readonly code?: string | undefined }) =>
    issue.code === 'invalid_key' ? message : undefined,
});

/** `template.ts` says what a template is. This only checks that outside data is one. */
const TEMPLATE: z.ZodType<Template> = z.strictObject({
  name: SLUG,
  title: TEXT,
  inputs: z.record(
    KEY,
    z.strictObject({
      type: TEXT,
      required: z.boolean().exactOptional(),
      many: z.boolean().exactOptional(),
    }),
    badKey('Expected a name like `ticket`'),
  ),
  limits: z.strictObject({
    max_rounds: z.int().positive(),
    // A week. A timer can't run for more than 24 days.
    step_timeout_min: z.int().positive().max(10_080),
  }),
  steps: z
    .record(
      KEY.refine((key) => key !== 'done'),
      z.strictObject({
        use: z
          .string()
          .regex(STEP_REF, 'Expected a step reference, like `build@latest`')
          .transform(parseStepRef),
        next: z.record(TEXT, TEXT),
      }),
      badKey('Expected a key like `your_review`, and not `done`, which ends the job'),
    )
    .refine((steps) => Object.keys(steps).length > 0, 'Expected at least one step'),
});

/** Reads a template's shape. `validateTemplate` checks it against the steps and integrations. */
export const loadTemplate = (text: string): Template => readYaml(text, TEMPLATE);
