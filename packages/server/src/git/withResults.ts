import type { StepContext, StepEvent, StepExecutor } from '@leo/core/executor';

type Results = Pick<Extract<StepEvent, { readonly type: 'ended' }>, 'commit' | 'changes' | 'spec'>;

/** Puts what a step left behind on its end. `collect` gets it once the step is over. */
export const withResults = (
  executor: StepExecutor,
  collect: (context: StepContext) => Promise<Results>,
): StepExecutor => ({
  async *run(context) {
    for await (const event of executor.run(context)) {
      yield event.type === 'ended' ? { ...event, ...(await collect(context)) } : event;
    }
  },
});
