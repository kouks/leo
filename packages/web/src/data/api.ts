/** `expired`: the server does not know this browser. `missing`: it has no such thing. */
export type ApiError = 'expired' | 'missing' | 'failed';

export type Answer<T> =
  { readonly value: T; readonly error: null } | { readonly value: null; readonly error: ApiError };

const ERRORS: Readonly<Record<number, ApiError>> = { 401: 'expired', 404: 'missing' };

const request = async <T>(path: string, init?: RequestInit): Promise<Answer<T>> => {
  try {
    const response = await fetch(path, init);
    if (!response.ok) return { value: null, error: ERRORS[response.status] ?? 'failed' };
    // The server is the other half of this app, and core's `api.ts` types both.
    return { value: (await response.json()) as T, error: null };
  } catch {
    return { value: null, error: 'failed' };
  }
};

/** Asks Leo for something. A failure comes back as a value. The browser adds the cookie. */
export const get = <T>(path: string): Promise<Answer<T>> => request(path);

/** Tells Leo to do something. */
export const post = <T>(path: string, body: unknown): Promise<Answer<T>> =>
  request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
