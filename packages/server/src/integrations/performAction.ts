import type { Report } from '@leo/core/reports';
import { z } from 'zod';

import { Refusal } from '../http/request';
import type { Registry } from './registry';

export type Wanted = {
  /** Both by their ids. */
  readonly integration: string;
  readonly action: string;
  readonly parameters: Readonly<Record<string, unknown>>;
  readonly signal: AbortSignal;
  readonly report: Report;
};

/**
 * The one way in which Leo writes to an outside service. It is in the job's log before it happens,
 * so there is no write that the owner can't see. Returns the action's outcome.
 */
export const performAction = async (
  integrations: Pick<Registry, 'open'>,
  { integration: id, action: actionId, parameters, signal, report }: Wanted,
): Promise<string> => {
  const { integration, call } = integrations.open(id);
  const action = integration.actions.find((each) => each.id === actionId);
  if (action === undefined) {
    throw new Refusal(404, `${integration.name} has no action "${actionId}"`);
  }
  const { error } = action.inputSchema.safeParse(parameters);
  if (error !== undefined) throw new Refusal(400, z.prettifyError(error));
  await report({ type: 'writing', service: integration.name, action: action.name, parameters });
  return call((context) => action.run(parameters, context), signal);
};
