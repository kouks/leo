import type { StepRef, StepRevision } from './step';
import type { Template, TemplateInput, TemplateStep } from './template';

export type TemplateProblem = {
  /** Where it is in the template: `steps.checks.next.fail`. */
  readonly field: string;
  readonly message: string;
};

/** Each type of input that Leo knows, by its id: `linear.ticket`. */
export type KnownInputTypes = Readonly<
  Record<string, { /** "Linear" */ readonly integration: string; readonly isOn: boolean }>
>;

/** What a template is checked against. */
export type TemplateSurroundings = {
  /** Throws when there is no such step. */
  readonly resolveStep: (ref: StepRef) => StepRevision;
  readonly inputTypes: KnownInputTypes;
};

/** A job can do without an input that is not required, so its integration may be off. */
const inputProblem = (
  { type, required = false }: TemplateInput,
  known: KnownInputTypes,
): string | null => {
  const found = known[type];
  if (found === undefined) return `No integration provides "${type}"`;
  return required && !found.isOn ? `${found.integration} is switched off` : null;
};

const checkInputs = ({ inputs }: Template, known: KnownInputTypes): TemplateProblem[] =>
  Object.entries(inputs).flatMap(([name, input]) => {
    const message = inputProblem(input, known);
    return message === null ? [] : [{ field: `inputs.${name}.type`, message }];
  });

/** Whether each outcome of the step is wired, and nothing else is. */
const checkOutcomes = (
  { use, next }: TemplateStep,
  resolveStep: TemplateSurroundings['resolveStep'],
): TemplateProblem[] => {
  try {
    const { outcomes } = resolveStep(use).definition;
    const wired = Object.keys(next);
    return [
      ...outcomes
        .filter((outcome) => !wired.includes(outcome))
        .map((outcome) => ({ field: `next.${outcome}`, message: 'This outcome leads nowhere' })),
      ...wired
        .filter((outcome) => !outcomes.includes(outcome))
        .map((outcome) => ({ field: `next.${outcome}`, message: 'The step has no such outcome' })),
    ];
  } catch (error) {
    return [{ field: 'use', message: (error as Error).message }];
  }
};

const checkTargets = ({ next }: TemplateStep, keys: readonly string[]): TemplateProblem[] =>
  Object.entries(next)
    .filter(([, target]) => target !== 'done' && !keys.includes(target))
    .map(([outcome, target]) => ({
      field: `next.${outcome}`,
      message: `"${target}" is neither a step nor \`done\``,
    }));

const reachable = ({ steps }: Template): ReadonlySet<string> => {
  const found = new Set(Object.keys(steps).slice(0, 1));
  // A set's loop also visits what is added while it runs.
  for (const key of found) {
    for (const target of Object.values(steps[key]?.next ?? {})) found.add(target);
  }
  return found;
};

/** Everything that could strand a job started from the template. Empty when it is fine. */
export const validateTemplate = (
  template: Template,
  { resolveStep, inputTypes }: TemplateSurroundings,
): readonly TemplateProblem[] => {
  const keys = Object.keys(template.steps);
  const reached = reachable(template);
  return [
    ...checkInputs(template, inputTypes),
    ...Object.entries(template.steps).flatMap(([key, step]) =>
      [...checkOutcomes(step, resolveStep), ...checkTargets(step, keys)].map((problem) => ({
        ...problem,
        field: `steps.${key}.${problem.field}`,
      })),
    ),
    ...keys
      .filter((key) => !reached.has(key))
      .map((key) => ({ field: `steps.${key}`, message: 'No path leads to this step' })),
  ];
};
