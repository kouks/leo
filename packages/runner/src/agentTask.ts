import type { StepContext } from '@leo/core/executor';

const inputsOf = ({ job }: StepContext): readonly string[] =>
  Object.entries(job.inputs).flatMap(([name, inputs]) =>
    inputs.map(({ ref, title, url }) =>
      [`- ${name}: ${ref}, "${title}"`, url].filter(Boolean).join(' '),
    ),
  );

/** The first message of a step's session. What the agent is there for is its system prompt. */
export const agentTask = (context: StepContext): string => {
  const inputs = inputsOf(context);
  return [
    `Do the step "${context.step.definition.name}", round ${context.round}.`,
    ...(inputs.length === 0 ? [] : [`The job's inputs:\n${inputs.join('\n')}`]),
    ...(context.note === null ? [] : [`The step before says:\n${context.note}`]),
  ].join('\n\n');
};
