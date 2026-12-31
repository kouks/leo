import type { StreamMessage } from '@leo/core/api';

import type { Exchange } from '../http/httpServer';
import type { JobBoard } from './jobBoard';

/** Tells both ends that the other is still there. */
const HEARTBEAT_MS = 15_000;

/** What may wait for a client that reads too slowly. Past that it has to connect again. */
const MAX_WAITING_BYTES = 1_000_000;

const eventOf = (message: StreamMessage): string =>
  `id: ${message.job.seq}\ndata: ${JSON.stringify(message)}\n\n`;

/** The last message the client saw. The browser sends it when it connects again. */
const lastSeen = ({ request }: Exchange): number | null => {
  const id = request.headers['last-event-id'];
  return typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : null;
};

/**
 * Sends each message as it comes, after those the client missed.
 *
 * shortcut: a browser opens six connections to one address, and each tab keeps one for this. A
 * seventh tab waits. Share one stream between tabs if that is ever a problem.
 */
export const streamEvents = (exchange: Exchange, board: JobBoard): void => {
  const { response } = exchange;
  const send = (text: string): void => {
    if (response.writableLength > MAX_WAITING_BYTES) response.destroy();
    else response.write(text);
  };

  response.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' });
  const seen = lastSeen(exchange);
  // Sent at once: the browser learns that it is connected, and what to ask for if it drops now.
  response.write(`retry: 1000\nid: ${seen ?? board.lastSeq()}\n\n`);
  if (seen !== null) response.write(board.since(seen).map(eventOf).join(''));

  const unsubscribe = board.subscribe((message) => {
    send(eventOf(message));
  });
  const heartbeat = setInterval(send, HEARTBEAT_MS, ':\n\n');
  response.on('close', () => {
    unsubscribe();
    clearInterval(heartbeat);
  });
};
