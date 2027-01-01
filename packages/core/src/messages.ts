import type { EventLog } from './eventLog';
import type { OwnerMessage } from './job';
import type { JobEvent } from './jobEvent';

export type Messages = {
  /** In order, and each once. Only the newest loop over them gets any. It ends with `stop`. */
  readonly messages: AsyncIterable<string>;
  readonly stop: () => void;
};

/** What the owner says to a job from now on. */
export const messagesTo = (log: Pick<EventLog, 'subscribe'>, jobId: string): Messages => {
  const unheard: string[] = [];
  let news = Promise.withResolvers<boolean>();
  let loops = 0;
  const unsubscribe = log.subscribe((event) => {
    if (event.type !== 'message' || event.jobId !== jobId) return;
    unheard.push(event.text);
    news.resolve(true);
  });
  return {
    messages: {
      async *[Symbol.asyncIterator]() {
        const own = (loops += 1);
        while ((await news.promise) && own === loops) {
          news = Promise.withResolvers();
          yield* unheard.splice(0);
        }
      },
    },
    stop: () => {
      unsubscribe();
      news.resolve(false);
    },
  };
};

/** What the owner said to a job, after an event. */
export const messagesAfter = (
  messages: readonly OwnerMessage[],
  event: JobEvent,
): readonly OwnerMessage[] => {
  if (event.type === 'message') return [...messages, { text: event.text, isRead: false }];
  if (event.type === 'step_started') return messages.filter(({ isRead }) => !isRead);
  if (event.type !== 'step_event' || event.event.type !== 'read') return messages;
  const read = messages.filter(({ isRead }) => isRead).length + event.event.messages;
  return messages.map(({ text, isRead }, index) => ({ text, isRead: isRead || index < read }));
};
