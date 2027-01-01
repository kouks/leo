import { existsSync } from 'node:fs';
import path from 'node:path';

import type { NewJob } from '@leo/core/api';
import { must } from '@leo/core/assert';
import type { Job } from '@leo/core/job';
import { z } from 'zod';

import type { JobSource } from '../git/jobClones';
import { templateNames } from '../leo';

const MAX_TASK = 100_000;

export const NEW_JOB: z.ZodType<NewJob> = z.strictObject({
  template: z.string().refine((name) => templateNames().includes(name), 'No such template'),
  repository: z
    .string()
    .refine((folder) => path.isAbsolute(folder), 'Expected a full path')
    .refine((folder) => existsSync(path.join(folder, '.git')), 'There is no git repository there'),
  name: z.string().trim().min(1).max(200),
  task: z.string().trim().min(1).max(MAX_TASK),
});

/** shortcut: the built-in template's names for its inputs. M6 makes a form from any template's. */
const TASK = 'ticket';
const REPOSITORY = 'repo';

export const inputsFor = ({ repository, name, task }: NewJob): Job['inputs'] => ({
  [TASK]: [{ ref: 'task', title: name, markdown: task }],
  [REPOSITORY]: [{ ref: repository, title: path.basename(repository) }],
});

/** `ticket.md`, or `docs-1.md` and on when there are many. */
const filesOf = (inputs: Job['inputs']): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Object.entries(inputs).flatMap(([name, all]) =>
      all.flatMap(({ markdown }, index) => {
        const number = all.length > 1 ? `-${index + 1}` : '';
        return markdown === undefined ? [] : [[`${name}${number}.md`, markdown] as const];
      }),
    ),
  );

/** What a job's clone is made from. */
export const sourceOf = ({ id, inputs }: Pick<Job, 'id' | 'inputs'>): JobSource => ({
  jobId: id,
  name: inputs[TASK]?.[0]?.title ?? '',
  repository: must(inputs[REPOSITORY]?.[0], `Job ${id} has no repository`).ref,
  inputs: filesOf(inputs),
});
