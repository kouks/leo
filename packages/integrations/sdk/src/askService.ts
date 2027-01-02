import type { IntegrationContext } from '@leo/core/integration';

type Request = {
  /** What the owner calls the service. */
  readonly service: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  /** Without one it is a `GET`. */
  readonly body?: object;
};

/** What a service answers over HTTP, whatever its status. `body` is null when it is not JSON. */
export const askService = async (
  { signal }: Pick<IntegrationContext, 'signal'>,
  { service, url, headers, body }: Request,
): Promise<{ readonly status: number; readonly body: unknown }> => {
  const sent = body !== undefined && { method: 'POST', body: JSON.stringify(body) };
  const all = { 'content-type': 'application/json', ...headers };
  try {
    // The headers have the owner's token, and a redirect could take it elsewhere.
    const response = await fetch(url, { ...sent, headers: all, signal, redirect: 'error' });
    const isJson = response.headers.get('content-type')?.includes('json') ?? false;
    return { status: response.status, body: isJson ? await response.json() : null };
  } catch (error) {
    signal.throwIfAborted();
    throw new Error(`${service} cannot be reached`, { cause: error });
  }
};
