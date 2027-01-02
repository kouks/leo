import { vi } from 'vitest';

import type { StreamMessage } from '@leo/core/api';

/** Stands in for the browser's `EventSource`. The test plays the server. */
export class FakeEventSource {
  static readonly CLOSED = 2;
  static readonly opened: FakeEventSource[] = [];

  readonly url: string;
  readyState = 0;
  onopen: () => void = () => undefined;
  onmessage: (event: { readonly data: string }) => void = () => undefined;
  onerror: () => void = () => undefined;

  constructor(url: string) {
    this.url = url;
    FakeEventSource.opened.push(this);
  }

  close(): void {
    this.readyState = FakeEventSource.CLOSED;
  }
}

/** What Leo answers, by path, and `POST /api/views` for what changes something. A number is a status without a body, a promise an answer that takes long. */
export type Answers = Record<string, unknown>;

/** Puts a fake Leo behind `fetch` and `EventSource`, until `vi.unstubAllGlobals()`. */
export const stubLeo = (answers: Answers) => {
  FakeEventSource.opened.length = 0;
  const asked: string[] = [];
  vi.stubGlobal('EventSource', FakeEventSource);
  vi.stubGlobal('fetch', async (path: string, { method = 'GET' }: RequestInit = {}) => {
    const name = method === 'GET' ? path : `${method} ${path}`;
    asked.push(name);
    const answer = (await answers[name]) ?? 404;
    return typeof answer === 'number'
      ? new Response('', { status: answer })
      : Response.json(answer);
  });
  const source = () => {
    const last = FakeEventSource.opened.at(-1);
    if (last === undefined) throw new Error('Nothing is connected');
    return last;
  };
  return {
    /** What it was asked, in order. */
    asked,
    streams: FakeEventSource.opened,
    open: () => {
      source().onopen();
    },
    send: (message: StreamMessage) => {
      source().onmessage({ data: JSON.stringify(message) });
    },
    /** The connection drops, and the browser tries again. */
    drop: () => {
      source().onerror();
    },
    /** Leo turns the browser away, which ends the stream. */
    refuse: () => {
      source().close();
      source().onerror();
    },
  };
};
