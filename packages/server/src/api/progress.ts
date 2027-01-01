import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';
import { applyEvent } from '@leo/core/jobState';

/** A job after some of its events, and when they happened. */
export type Progress = {
  readonly job: Job;
  readonly startedAt: string;
  /** What each of its sessions has used. */
  readonly tokens: Readonly<Record<string, number>>;
  readonly last: Pick<LoggedEvent, 'seq' | 'at'>;
};

const tokensIn = (event: LoggedEvent): Progress['tokens'] => {
  if (event.type !== 'step_event' || event.event.type !== 'usage') return {};
  const { session, tokens } = event.event;
  return { [session]: tokens };
};

export const advance = (before: Progress | undefined, event: LoggedEvent): Progress => ({
  job: applyEvent(before?.job, event),
  startedAt: before?.startedAt ?? event.at,
  tokens: { ...before?.tokens, ...tokensIn(event) },
  last: { seq: event.seq, at: event.at },
});
