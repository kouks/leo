import { existsSync } from 'node:fs';
import path from 'node:path';

import type { NewJob, NewLocalJob } from '@leo/core/newJob';
import { must } from '@leo/core/assert';
import type { Job, JobOptions } from '@leo/core/job';
import type { Template } from '@leo/core/template';
import { z } from 'zod';

import type { JobSource } from '../git/jobClones';
import { jobNameOf, repositoryOf } from '../api/jobSummary';
import { templateNames } from '../leo';

type About = Pick<Job, 'id' | 'template' | 'inputs' | 'options'>;

const MAX_TASK = 100_000;

const TEMPLATE = z.string().refine((name) => templateNames().includes(name), 'No such template');

/** Without what git allows in no name, and would take for a pattern. */
const BRANCH = z
  .string()
  .trim()
  .max(200)
  .regex(/^(?!.*\.\.)[^\s~^:?*[\\]+$/, 'That is no name for a branch');

export const NEW_JOB: z.ZodType<NewJob> = z.strictObject({
  template: TEMPLATE,
  inputs: z.record(z.string(), z.array(z.string().trim().min(1).max(500)).max(20)),
  baseBranch: BRANCH.exactOptional(),
  maxRounds: z
    .int('Expected 1 to 10')
    .min(1, 'Expected 1 to 10')
    .max(10, 'Expected 1 to 10')
    .exactOptional(),
  notes: z.string().trim().max(MAX_TASK).exactOptional(),
  approveSpec: z.boolean().exactOptional(),
  draftPr: z.boolean().exactOptional(),
});

export const NEW_LOCAL_JOB: z.ZodType<NewLocalJob> = z.strictObject({
  template: TEMPLATE,
  repository: z
    .string()
    .refine((folder) => path.isAbsolute(folder), 'Expected a full path')
    .refine((folder) => existsSync(path.join(folder, '.git')), 'There is no git repository there'),
  name: z.string().trim().min(1).max(200),
  task: z.string().trim().min(1).max(MAX_TASK),
});

const withRounds = (template: Template, max_rounds: number): Template => ({
  ...template,
  limits: { ...template.limits, max_rounds },
});

/** The template as this job has it, and what else the owner chose. */
export const choicesIn = (
  { maxRounds, baseBranch, notes = '', approveSpec, draftPr }: NewJob,
  template: Template,
): { readonly template: Template; readonly options: JobOptions } => {
  const specs = Object.keys(template.steps).filter((key) => template.steps[key]?.use.id === 'spec');
  return {
    template: maxRounds === undefined ? template : withRounds(template, maxRounds),
    options: {
      ...(baseBranch !== undefined && { baseBranch }),
      ...(notes !== '' && { notes }),
      ...(approveSpec === true && { approve: specs }),
      ...(draftPr === true && { draftPr }),
    },
  };
};

/** shortcut: the built-in template's names for its inputs. Look for them by type once it has company. */
export const localInputs = ({ repository, name, task }: NewLocalJob): Job['inputs'] => ({
  ticket: [{ ref: 'task', title: name, markdown: task }],
  repo: [{ ref: repository, title: path.basename(repository) }],
});

/**
 * `ticket.md`, or `docs-1.md` and on for an input that takes many. The owner's own notes do not say
 * that they are a copy, which agents take for information only.
 */
const filesOf = ({ template, inputs, options }: About): Readonly<Record<string, string>> => ({
  ...(options.notes !== undefined && {
    'notes.md': `# Notes from the owner\n\n${options.notes}\n`,
  }),
  ...Object.fromEntries(
    Object.entries(template.inputs).flatMap(([name, { many = false }]) =>
      (inputs[name] ?? []).flatMap(({ markdown }, index) => {
        const number = many ? `-${index + 1}` : '';
        return markdown === undefined ? [] : [[`${name}${number}.md`, markdown] as const];
      }),
    ),
  ),
});

/** What a job's clone is made from. */
export const sourceOf = (job: About): JobSource => ({
  jobId: job.id,
  name: jobNameOf(job),
  repository: must(repositoryOf(job), `Job ${job.id} has no repository`).ref,
  ...(job.options.baseBranch !== undefined && { baseBranch: job.options.baseBranch }),
  inputs: filesOf(job),
});
