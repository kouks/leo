import type { StreamMessage } from '@leo/core/api';

import type { Exchange } from '../http/httpServer';
import type { Registry } from '../integrations/registry';
import type { JobBoard } from './jobBoard';

/** Tells both ends that the other is still there. */
const HEARTBEAT_MS = 15_000;

/** What may wait for a client that reads too slowly. Past that it has to connect again. */
const MAX_WAITING_BYTES = 1_000_000;

/** Only a job's message has an id. Without one the browser keeps the last it had. */
const eventOf = (message: StreamMessage): string => {
  const id = message.type === 'job' ? `id: ${message.job.seq}\n` : '';
  return `${id}data: ${JSON.stringify(message)}\n\n`;
};

/** The last message the client saw. The browser sends it when it connects again. */
const lastSeen = ({ request }: Exchange): number | null => {
  const id = request.headers['last-event-id'];
  return typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null;
};

type StreamSources = {
  readonly board: JobBoard;
  readonly integrations: Pick<Registry, 'list' | 'subscribe'>;
};

/**
 * Sends each message as it comes, after those the client missed.
 *
 * shortcut: a browser opens six connections to one address, and each tab keeps one for this. A
 * seventh tab waits. Share one stream between tabs if that is ever a problem.
 */
export const streamEvents = (exchange: Exchange, { board, integrations }: StreamSources): void => {
  const { response } = exchange;
  const send = (text: string): void => {
    if (response.writableLength > MAX_WAITING_BYTES) response.destroy();
    else response.write(text);
  };

  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  const seen = lastSeen(exchange);
  // Sent at once: the browser learns that it is connected, and what to ask for if it drops now.
  response.write(`retry: 1000\nid: ${seen ?? board.lastSeq()}\n\n`);
  const sendIntegrations = (): void => {
    send(eventOf({ type: 'integrations', integrations: integrations.list() }));
  };
  if (seen !== null) {
    response.write(board.since(seen).map(eventOf).join(''));
    sendIntegrations();
  }

  const stops = [
    board.subscribe((message) => {
      send(eventOf(message));
    }),
    integrations.subscribe(sendIntegrations),
  ];
  const heartbeat = setInterval(send, HEARTBEAT_MS, ':\n\n');
  response.on('close', () => {
    for (const stop of stops) stop();
    clearInterval(heartbeat);
  });
};
