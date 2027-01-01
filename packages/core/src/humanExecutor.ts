import type { Choice } from './ask';
import { must } from './assert';
import type { StepExecutor } from './executor';
import type { JobTemplate } from './job';

/** The name of the step that an outcome leads back to. Null when the job goes on with it. */
const backTo = ({ steps }: JobTemplate, step: string, outcome: string): string | null => {
  const order = Object.keys(steps);
  const target = steps[step]?.next[outcome] ?? '';
  const isBack = order.includes(target) && order.indexOf(target) <= order.indexOf(step);
  return isBack ? must(steps[target], 'It was found').use.definition.name : null;
};

const choicesOf = (template: JobTemplate, key: string, outcomes: readonly string[]) =>
  outcomes.map((id): Choice => {
    const back = backTo(template, key, id);
    return back === null
      ? { id, label: id.charAt(0).toUpperCase() + id.slice(1) }
      : { id, label: `Send back to ${back}`, needsNote: true };
  });

/** Asks the owner the step's question, and ends with what they choose. */
export const humanExecutor: StepExecutor = {
  async *run({ job, step: { definition } }) {
    const key = must(job.currentStep, 'A step runs in a job');
    const answer = job.answer?.answer;
    if (answer !== undefined && 'choice' in answer) {
      const { choice: outcome, note } = answer;
      yield await Promise.resolve({
        type: 'ended' as const,
        outcome,
        ...(note !== undefined && { note }),
      });
      return;
    }
    const choices = choicesOf(job.template, key, definition.outcomes);
    const prompt = definition.type === 'human' ? definition.prompt : definition.name;
    yield { type: 'waiting', ask: { kind: 'question', prompt, choices } };
  },
};
