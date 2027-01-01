import type { JobMessage } from '@leo/core/api';
import { controlProblems } from '@leo/core/controls';
import type { LoggedEvent } from '@leo/core/eventLog';
import type { PlanUsage } from '@leo/core/executor';
import { itemOf } from '@leo/core/inbox';

import { activityOf } from './activity';
import { summaryOf } from './jobSummary';
import { advance, type Progress, unreadIn } from './progress';
import { specOf } from './spec';

/** What an event tells of the owner's plan. */
export const planIn = (event: LoggedEvent): PlanUsage | null =>
  event.type === 'step_event' && event.event.type === 'plan' ? event.event.usage : null;

/** What an event means to the web, given the job on both sides of it. */
export const messageOf = (
  before: Progress | undefined,
  after: Progress,
  event: LoggedEvent,
): JobMessage => ({
  type: 'job',
  job: summaryOf(after),
  activity: activityOf(before?.job, event),
  unread: unreadIn(after),
  spec: specOf(event),
  checks: event.type === 'step_ended' ? (event.checks ?? null) : null,
  item: event.type === 'waiting' ? itemOf(event) : null,
  controls: controlProblems(after.job),
  plan: planIn(event),
});

/** One message for each of a job's events, of which it needs all. */
export const messagesOf = (events: readonly LoggedEvent[]): readonly JobMessage[] => {
  let progress: Progress | undefined;
  return events.map((event) => {
    const before = progress;
    progress = advance(before, event);
    return messageOf(before, progress, event);
  });
};
