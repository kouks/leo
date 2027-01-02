import { createHash } from 'node:crypto';

import type { StepContext } from '@leo/core/executor';
import type { Report } from '@leo/core/reports';
import { z } from 'zod';

import { Refusal } from '../http/request';
import type { Registry } from './registry';

type Integrations = Pick<Registry, 'open'>;

export type Wanted = {
  /** Both by their ids. */
  readonly integration: string;
  readonly action: string;
  readonly parameters: Readonly<Record<string, unknown>>;
  /** The run that wants it. */
  readonly context: Pick<StepContext, 'job' | 'round'>;
  readonly signal: AbortSignal;
  readonly report: Report;
};

/** Throws a `Refusal` if there is no such action, or if its integration is off. */
export const openAction = (
  integrations: Integrations,
  { integration: id, action: actionId }: Pick<Wanted, 'integration' | 'action'>,
) => {
  const { integration, call } = integrations.open(id);
  const action = integration.actions.find((each) => each.id === actionId);
  if (action !== undefined) return { service: integration.name, action, call };
  throw new Refusal(404, `${integration.name} has no action "${actionId}"`);
};

/**
 * A UUID that is the same for the same write of the same run. The inputs and the commit tell this
 * job from one with its number in another data folder.
 */
const keyOf = ({ integration, action, parameters, context: { job, round } }: Wanted): string => {
  const { id, inputs, commit, currentStep } = job;
  const wanted = [id, inputs, commit, currentStep, round, integration, action, parameters];
  const hash = createHash('sha256').update(JSON.stringify(wanted)).digest('hex');
  const parts = [
    [0, 8],
    [8, 12],
    [13, 16],
    [17, 20],
    [20, 32],
  ] as const;
  const [a, b, c, d, e] = parts.map(([from, to]) => hash.slice(from, to));
  return `${a}-${b}-4${c}-8${d}-${e}`;
};

/**
 * The one way in which Leo writes to an outside service. It is in the job's log before it happens,
 * so there is no write that the owner can't see. Returns the action's outcome.
 */
export const performAction = async (
  integrations: Integrations,
  wanted: Wanted,
): Promise<string> => {
  const { parameters, signal, report } = wanted;
  const { service, action, call } = openAction(integrations, wanted);
  const { error } = action.inputSchema.safeParse(parameters);
  if (error !== undefined) throw new Refusal(400, z.prettifyError(error));
  await report({ type: 'writing', service, action: action.name, parameters });
  const more = {
    key: keyOf(wanted),
    say: (text: string) => report({ type: 'output', text }),
  };
  return call((context) => action.run(parameters, { ...context, ...more }), signal);
};
