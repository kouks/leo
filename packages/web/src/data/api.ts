import type { Problem } from '@leo/core/problem';

/**
 * `expired`: the server does not know this browser. `missing`: it has no such thing. `late`: things
 * have moved on.
 */
export type ApiError = 'expired' | 'missing' | 'late' | 'failed';

export type Answer<T> =
  { readonly value: T; readonly error: null } | { readonly value: null; readonly error: ApiError };

const ERRORS: Readonly<Record<number, ApiError>> = { 401: 'expired', 404: 'missing', 409: 'late' };

const request = async <T>(path: string, init?: RequestInit): Promise<Answer<T>> => {
  try {
    const response = await fetch(path, init);
    if (!response.ok) return { value: null, error: ERRORS[response.status] ?? 'failed' };
    // The server is the other half of this app, and core's `api.ts` types both.
    const value: unknown = response.status === 204 ? null : await response.json();
    return { value: value as T, error: null };
  } catch {
    return { value: null, error: 'failed' };
  }
};

/** Asks Leo for something. A failure comes back as a value. The browser adds the cookie. */
export const get = <T>(path: string): Promise<Answer<T>> => request(path);

const sent = (method: string, body: unknown): RequestInit => ({
  method,
  keepalive: true,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});

/** Tells Leo to do something, even if the page closes right after. */
export const post = <T>(path: string, body: unknown): Promise<Answer<T>> =>
  request(path, sent('POST', body));

/** Changes something that Leo keeps. */
export const patch = <T>(path: string, body: unknown): Promise<Answer<T>> =>
  request(path, sent('PATCH', body));

/** Deletes it. */
export const remove = (path: string): Promise<Answer<null>> => request(path, { method: 'DELETE' });

/** What came of asking for something that Leo may refuse, with its reasons in words for the owner. */
export type Attempt<T> =
  | { readonly value: T; readonly problem: null }
  | { readonly value: null; readonly problem: Problem };

/** Asks Leo for something, or tells it to do something, that it may refuse. */
export const attempt = async <T>(
  method: 'GET' | 'POST' | 'PATCH',
  path: string,
  body?: unknown,
): Promise<Attempt<T>> => {
  try {
    const response = await fetch(path, sent(method, body));
    const answer: unknown = response.status === 204 ? null : await response.json();
    if (response.ok) return { value: answer as T, problem: null };
    return { value: null, problem: answer as Problem };
  } catch {
    return { value: null, problem: { error: 'Leo did not answer.' } };
  }
};
