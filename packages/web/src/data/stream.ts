import type { StreamMessage } from '@leo/core/api';

import { get } from './api';
import type { Connection } from './leoState';

const RETRY_MS = 2000;

export type StreamOptions = {
  readonly onConnection: (connection: Connection) => void;
  /** The stream begins here. What happened before has to be loaded. */
  readonly onStart: () => void;
  readonly onMessage: (message: StreamMessage) => void;
};

export type Stream = {
  /** Begins again from nothing, as after a load that failed. */
  readonly restart: () => void;
  readonly close: () => void;
};

/** One connection, which the browser itself opens again when it drops. */
const listen = (options: StreamOptions, onRefused: () => void): EventSource => {
  const { onConnection, onStart, onMessage } = options;
  const source = new EventSource('/api/events');
  let isNew = true;
  source.onopen = () => {
    onConnection('live');
    // After a drop the browser says where it was, and Leo sends what it missed.
    if (isNew) onStart();
    isNew = false;
  };
  source.onmessage = ({ data }: MessageEvent<string>) => {
    onMessage(JSON.parse(data) as StreamMessage);
  };
  source.onerror = () => {
    onConnection('lost');
    if (source.readyState === EventSource.CLOSED) onRefused();
  };
  return source;
};

/** Follows Leo's events for as long as the session lasts. */
export const openStream = (options: StreamOptions): Stream => {
  let retry: ReturnType<typeof setTimeout> | undefined;
  let source: EventSource | null = null;
  let isClosed = false;

  const open = (): void => {
    source = listen(options, restart);
  };
  const reopen = async (): Promise<void> => {
    const { error } = await get('/api/health');
    if (isClosed) return;
    if (error === 'expired') options.onConnection('expired');
    else retry = setTimeout(open, RETRY_MS);
  };
  const restart = (): void => {
    // Without a source it is on its way already.
    if (isClosed || source === null) return;
    source.close();
    source = null;
    options.onConnection('lost');
    void reopen();
  };

  open();
  return {
    restart,
    close: () => {
      isClosed = true;
      source?.close();
      clearTimeout(retry);
    },
  };
};
