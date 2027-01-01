import type { DatabaseSync } from 'node:sqlite';

import type { JobEvent } from './jobEvent';

export type LoggedEvent = JobEvent & {
  /** The event's place in the whole log, across jobs. */
  readonly seq: number;
  /** ISO time. */
  readonly at: string;
};

export type WaitingEvent = Extract<LoggedEvent, { readonly type: 'waiting' }>;

/** Every job's events, written once and never changed. */
export type EventLog = {
  readonly append: (event: JobEvent) => LoggedEvent;
  readonly eventsOf: (jobId: string) => readonly LoggedEvent[];
  readonly eventsSince: (seq: number) => readonly LoggedEvent[];
  /** The last event of every job that waits for the owner, oldest first: what it asks. */
  readonly waiting: () => readonly WaitingEvent[];
  readonly jobCount: () => number;
  /**
   * Calls back with each event once it is stored, and returns the way to stop. The callback must
   * not throw: `append` would pass the error on although the event is in the log.
   */
  readonly subscribe: (listener: (event: LoggedEvent) => void) => () => void;
};

type Row = {
  readonly seq: number;
  readonly job_id: string;
  readonly type: string;
  readonly payload: string;
  readonly at: string;
};

const eventOf = (row: Row): LoggedEvent => {
  const { seq, job_id: jobId, type, payload, at } = row;
  const event: unknown = { ...(JSON.parse(payload) as object), jobId, type, seq, at };
  return event as LoggedEvent;
};

export const createEventLog = (db: DatabaseSync, now: () => Date): EventLog => {
  const insert = db.prepare('insert into events (job_id, type, payload, at) values (?, ?, ?, ?)');
  const ofJob = db.prepare('select * from events where job_id = ? order by seq');
  const since = db.prepare('select * from events where seq > ? order by seq');
  const waiting = db.prepare(
    `select * from events where type = 'waiting'
      and seq in (select max(seq) from events group by job_id) order by seq`,
  );
  const jobs = db.prepare('select count(distinct job_id) as count from events');
  const listeners = new Set<(event: LoggedEvent) => void>();

  return {
    append: (event) => {
      const { jobId, type, ...payload } = event;
      const at = now().toISOString();
      const { lastInsertRowid } = insert.run(jobId, type, JSON.stringify(payload), at);
      const logged = { ...event, seq: Number(lastInsertRowid), at };
      for (const listener of listeners) listener(logged);
      return logged;
    },
    eventsOf: (jobId) => (ofJob.all(jobId) as Row[]).map(eventOf),
    eventsSince: (seq) => (since.all(seq) as Row[]).map(eventOf),
    waiting: () =>
      (waiting.all() as Row[]).map(eventOf).filter((event) => event.type === 'waiting'),
    jobCount: () => Number(jobs.get()?.['count']),
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
};
