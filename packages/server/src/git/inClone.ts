import type { StepExecutor } from '@leo/core/executor';
import type { Job } from '@leo/core/job';

import type { JobClones, JobSource } from './jobClones';

/** Gives each step the job's clone to work in, and fetches what it committed before it ends. */
export const inClone = (
  executor: StepExecutor,
  clones: JobClones,
  sourceOf: (job: Job) => JobSource,
): StepExecutor => ({
  async *run(context) {
    const source = sourceOf(context.job);
    await clones.open(source);
    for await (const event of executor.run(context)) {
      yield event.type === 'ended' ? { ...event, commit: await clones.collect(source) } : event;
    }
  },
});
