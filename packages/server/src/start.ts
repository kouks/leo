import { readFileSync } from 'node:fs';

import type { NewLocalJob } from '@leo/core/newJob';

import { leoHome } from './leo';
import type { Output } from './output';
import { readLink } from './serverFile';
import type { StartArgs } from './startArgs';

const NOT_RUNNING = 'Leo is not running. Start it with `pnpm leo serve`.';

/** The first line of a task names its job. */
const nameOf = (task: string): string =>
  (task.trim().split('\n')[0] ?? '').replace(/^#+\s*/, '').slice(0, 200);

/** Asks the running Leo, as its own page would. Returns the new job's address. */
const post = async (link: string, job: NewLocalJob): Promise<string> => {
  const { origin } = new URL(link);
  const { headers } = await fetch(link, { redirect: 'manual' });
  const response = await fetch(`${origin}/api/jobs/local`, {
    method: 'POST',
    headers: {
      origin,
      'content-type': 'application/json',
      cookie: headers.get('set-cookie')?.split(';')[0] ?? '',
    },
    body: JSON.stringify(job),
  });
  if (!response.ok) throw new Error(((await response.json()) as { error: string }).error);
  return `${origin}/jobs/${((await response.json()) as { id: string }).id}`;
};

/** Starts a job on the running Leo. Returns the process's exit code. */
export const start = async (args: StartArgs, { print, complain }: Output): Promise<number> => {
  const link = readLink(leoHome());
  try {
    const task = readFileSync(args.task, 'utf8');
    if (link === null) throw new Error(NOT_RUNNING);
    const { template, repository } = args;
    print(await post(link, { template, repository, name: nameOf(task), task }));
    return 0;
  } catch (error) {
    // `fetch` throws a TypeError when nothing answers.
    complain(error instanceof TypeError ? NOT_RUNNING : (error as Error).message);
    return 1;
  }
};
