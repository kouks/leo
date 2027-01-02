import type { Choice, Property } from './choices';

/** What stories and tests of the Jobs screen's controls share. */

const choice = (label: string, count: number): Choice => ({ id: label, label, count });
const property = (name: string, choices: readonly Choice[]): Property => ({
  id: name,
  name,
  choices,
  chosen: [],
});

export const QUICK: readonly Choice[] = [
  choice('Needs you', 4),
  choice('Sent back', 3),
  choice('Failed or stopped', 2),
  choice('Changed today', 7),
];

export const PROPERTIES: readonly Property[] = [
  { ...property('Needs you', [choice('Yes', 4)]), isQuickOnly: true },
  property('Status', [
    choice('Waiting for you', 4),
    choice('Working', 2),
    choice('Paused', 0),
    choice('Failed', 1),
    choice('Stopped', 1),
    choice('Done', 21),
  ]),
  property('Template', [choice('Implement a feature', 26), choice('Plan a project', 3)]),
  property('Step', [choice('Spec', 3), choice('Build', 2), choice('Your review', 1)]),
  property('Source', [choice('Linear', 24), choice('Task', 5)]),
  property('Repository', [
    choice('acme/web', 20),
    choice('acme/a-repository-with-quite-a-long-name', 9),
  ]),
  property('Rounds', [choice('2 or more', 3), choice('At the limit', 1)]),
  property('Started', [choice('Today', 4), choice('Last 7 days', 12), choice('Last 30 days', 29)]),
  property('Usage', [choice('Over 100k tokens', 12), choice('Over 1M tokens', 2)]),
];

/** The same, with filters. */
export const filteredBy = (
  chosen: Readonly<Record<string, readonly string[]>>,
): readonly Property[] =>
  PROPERTIES.map((each) => ({ ...each, chosen: chosen[each.id] ?? each.chosen }));
