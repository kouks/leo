import type { Choice } from './ask';
import { must } from './assert';
import type { StepExecutor } from './executor';
import type { JobTemplate } from './job';

/** Whether an outcome leads to the same step or to one before it. */
const isSendBack = ({ steps }: JobTemplate, step: string, outcome: string): boolean => {
  const order = Object.keys(steps);
  const target = order.indexOf(steps[step]?.next[outcome] ?? '');
  return target !== -1 && target <= order.indexOf(step);
};

const choicesOf = (template: JobTemplate, key: string, outcomes: readonly string[]) =>
  outcomes.map((id): Choice => ({
    id,
    label: id.charAt(0).toUpperCase() + id.slice(1),
    needsNote: isSendBack(template, key, id),
  }));

/** Asks the owner the step's question, and ends with what they choose. */
export const humanExecutor: StepExecutor = {
  async *run({ job, step: { definition } }) {
    const key = must(job.currentStep, 'A step runs in a job');
    const answer = job.answers.at(-1)?.answer;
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
