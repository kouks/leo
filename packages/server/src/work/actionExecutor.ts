import { invariant } from '@leo/core/assert';
import type { StepExecutor } from '@leo/core/executor';
import { fillIn, type Places } from '@leo/core/fillIn';
import type { Job } from '@leo/core/job';
import { createReports } from '@leo/core/reports';

import { jobNameOf } from '../api/jobSummary';
import { branchOf } from '../git/jobClones';
import { openAction, performAction } from '../integrations/performAction';
import type { Registry } from '../integrations/registry';

/** What the parameters of an action step can refer to. */
const placesOf = (job: Job): Places => {
  const { id, commit, inputs, results, template } = job;
  const name = jobNameOf(job);
  return {
    job: { id, name, commit, branch: branchOf({ jobId: id, name }) },
    // `inputs.ticket.ref`, and `inputs.docs.0.ref` for an input that takes many.
    inputs: Object.fromEntries(
      Object.entries(template.inputs).map(([key, { many = false }]) => [
        key,
        many ? inputs[key] : inputs[key]?.[0],
      ]),
    ),
    steps: results,
  };
};

/** Runs a step that is one action of one integration, in Leo's own process. */
export const createActionExecutor = (integrations: Pick<Registry, 'open'>): StepExecutor => ({
  async *run(context) {
    const { definition } = context.step;
    invariant(definition.type === 'action', `"${definition.id}" is not an action step`);
    const { integration, action, outcomes } = definition;
    const parameters = fillIn(definition.parameters, placesOf(context.job)) as Places;
    // Before the write: after it, the job would be stuck with an outcome that leads nowhere.
    const strange = openAction(integrations, definition).action.outcomes.find(
      (outcome) => !outcomes.includes(outcome),
    );
    invariant(strange === undefined, `"${action}" can end with "${strange}", unlike its step`);
    const { report, ...reports } = createReports();
    const { signal } = context;
    const wanted = { integration, action, parameters, context, signal, report };
    const work = {
      async *[Symbol.asyncIterator]() {
        yield await performAction(integrations, wanted);
      },
    };
    for await (const next of reports.among(work)) {
      yield 'report' in next ? next.report : { type: 'ended', outcome: next.item };
    }
  },
});
