import { type Answer, answerProblem, type InboxItem } from './ask';
import { invariant, must } from './assert';
import type { EventLog } from './eventLog';

/** What waits for the owner, oldest first. A job asks one thing at a time, in its last event. */
export const openItems = (log: Pick<EventLog, 'waiting'>): readonly InboxItem[] =>
  log
    .waiting()
    .map(({ seq, jobId, step, at, ask }) => ({ id: String(seq), jobId, step, raisedAt: at, ask }));

/** The open item that this answers. Throws if there is none, or if the answer does not fit it. */
export const itemFor = (
  log: Pick<EventLog, 'waiting'>,
  itemId: string,
  answer: Answer,
): InboxItem => {
  const item = must(
    openItems(log).find(({ id }) => id === itemId),
    `Nothing with the id ${itemId} waits for an answer`,
  );
  const problem = answerProblem(item.ask, answer);
  invariant(problem === null, `Cannot answer "${item.ask.prompt}": ${problem}`);
  return item;
};
