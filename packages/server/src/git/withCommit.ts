import type { StepExecutor } from '@leo/core/executor';
import type { Job } from '@leo/core/job';

/** Fetches what a step committed once it has ended, and puts the last commit on its end. */
export const withCommit = (
  executor: StepExecutor,
  collect: (job: Job) => Promise<string>,
): StepExecutor => ({
  async *run(context) {
    for await (const event of executor.run(context)) {
      yield event.type === 'ended' ? { ...event, commit: await collect(context.job) } : event;
    }
  },
});
