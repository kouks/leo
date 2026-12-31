import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

/** Keeps out everyone but the browser that opened the link `leo serve` printed. */
export type Guard = {
  /** The path that signs the browser in. It carries the token. */
  readonly signInPath: string;
  /** The cookie for the right token. Null for a wrong one. */
  readonly signIn: (token: string | null) => string | null;
  /** The status to turn a request away with. Null lets it in. */
  readonly refuse: (request: IncomingMessage) => 401 | 403 | null;
};

const digest = (text: string) => createHash('sha256').update(text).digest();

const cookieOf = ({ headers }: IncomingMessage, name: string): string | undefined =>
  headers.cookie
    ?.split('; ')
    .find((cookie) => cookie.startsWith(`${name}=`))
    ?.slice(name.length + 1);

/** A browser leaves `Origin` out only when it reads from the page's own origin or opens a page. */
const isForeign = ({ method, headers }: IncomingMessage, own: string): boolean =>
  headers.origin === undefined ? method !== 'GET' : headers.origin !== own;

export const createGuard = (origin: string): Guard => {
  const token = randomBytes(32).toString('base64url');
  const expected = digest(token);
  const isToken = (text: string) => timingSafeEqual(digest(text), expected);
  // Browsers share cookies between the ports of a host, so each server's has its own name.
  const cookie = `leo_${new URL(origin).port}`;

  return {
    signInPath: `/open?token=${token}`,
    signIn: (text) =>
      isToken(text ?? '') ? `${cookie}=${token}; HttpOnly; SameSite=Strict; Path=/` : null,
    refuse: (request) => {
      if (isForeign(request, origin)) return 403;
      return isToken(cookieOf(request, cookie) ?? '') ? null : 401;
    },
  };
};
