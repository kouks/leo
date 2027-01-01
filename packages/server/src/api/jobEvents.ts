import type { EventLog, LoggedEvent } from '@leo/core/eventLog';

import { Refusal } from '../http/request';

/** All that happened to a job that somebody asks for. */
export const eventsOf = (log: EventLog, id = ''): readonly LoggedEvent[] => {
  const events = log.eventsOf(id);
  if (events.length === 0) throw new Refusal(404, 'There is no such job.');
  return events;
};
