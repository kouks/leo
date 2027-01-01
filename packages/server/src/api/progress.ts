import type { LoggedEvent } from '@leo/core/eventLog';
import type { Job } from '@leo/core/job';
import { applyEvent } from '@leo/core/jobState';

/** A job after some of its events, and when they happened. */
export type Progress = {
  readonly job: Job;
  readonly startedAt: string;
  /** What each of its sessions has used. */
  readonly tokens: Readonly<Record<string, number>>;
  /** The `seq` of each thing that the owner said to its agents, as `job.messages` has them. */
  readonly said: readonly number[];
  readonly last: Pick<LoggedEvent, 'seq' | 'at'>;
};

const tokensIn = (event: LoggedEvent): Progress['tokens'] => {
  if (event.type !== 'step_event' || event.event.type !== 'usage') return {};
  const { session, tokens } = event.event;
  return { [session]: tokens };
};

const saidIn = (event: LoggedEvent): Progress['said'] =>
  event.type === 'message' ? [event.seq] : [];

export const advance = (before: Progress | undefined, event: LoggedEvent): Progress => ({
  job: applyEvent(before?.job, event),
  startedAt: before?.startedAt ?? event.at,
  tokens: { ...before?.tokens, ...tokensIn(event) },
  said: [...(before?.said ?? []), ...saidIn(event)],
  last: { seq: event.seq, at: event.at },
});

/** What the owner said that no agent has read yet. */
export const unreadIn = ({ job, said }: Progress): readonly number[] =>
  said.filter((_, index) => job.messages[index]?.isRead === false);
