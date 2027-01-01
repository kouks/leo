import type { JobDetail } from '@leo/core/api';
import { invariant, must } from '@leo/core/assert';
import type { LoggedEvent } from '@leo/core/eventLog';

import { messagesOf } from './jobMessages';
import { inputsOf, stepsOf } from './jobSummary';

/** Everything the Job screen shows, from all of the job's events. */
export const detailOf = (events: readonly LoggedEvent[]): JobDetail => {
  const [started] = events;
  invariant(started?.type === 'started', 'A job’s log begins with its start');
  const messages = messagesOf(events);
  const {
    job: summary,
    item,
    controls,
    unread,
  } = must(messages.at(-1), 'Every event has a message');
  return {
    summary,
    item,
    controls,
    unread,
    steps: stepsOf(started.template),
    activity: messages.flatMap(({ activity }) => activity ?? []).reverse(),
    spec: messages.findLast(({ spec }) => spec !== null)?.spec ?? null,
    checks: messages.findLast(({ checks }) => checks !== null)?.checks ?? [],
    inputs: inputsOf(started),
  };
};
