import { once } from 'node:events';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

import { createGuard, type Guard } from './guard';
import { sendJson, sendText } from './reply';
import { Refusal } from './request';
import { sendWebFile } from './webFiles';

/** Only this computer can connect. */
const HOST = '127.0.0.1';

const HEADERS = {
  // React Aria puts a few styles on the page itself, and the build puts small fonts in the stylesheet.
  'content-security-policy':
    "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
};

const REFUSALS = {
  401: 'Open the link that `leo serve` printed.',
  403: 'Only Leo’s own page may ask for this.',
};

/** What a route gets. The path's `:id` is in `params`. */
export type Exchange = {
  readonly request: IncomingMessage;
  readonly response: ServerResponse;
  readonly url: URL;
  readonly params: Readonly<Record<string, string | undefined>>;
};

/** What the server answers under `/api`, by path: `/api/jobs` reads, and `POST /api/jobs` does. */
export type Routes = Readonly<Record<string, (exchange: Exchange) => void | Promise<void>>>;

export type HttpServerOptions = {
  /** 0 takes any free one. */
  readonly port: number;
  readonly webDir: string;
  readonly routes: Routes;
  readonly complain: (line: string) => void;
};

export type HttpServer = {
  /** The address that signs the owner's browser in. */
  readonly link: string;
  readonly close: () => Promise<void>;
};

const signIn = (response: ServerResponse, guard: Guard, token: string | null): void => {
  const cookie = guard.signIn(token);
  if (cookie === null) sendText(response, 401, REFUSALS[401]);
  else response.writeHead(302, { location: '/', 'set-cookie': cookie }).end();
};

const createRouter = (routes: Routes) => {
  const patterns = Object.entries(routes).map(([name, handle]) => {
    const [pathname = '', method = 'GET'] = name.split(' ').reverse();
    return { pattern: new URLPattern({ pathname }), method, handle };
  });
  return async (exchange: Omit<Exchange, 'params'>): Promise<void> => {
    for (const { pattern, method, handle } of patterns) {
      const params = pattern.exec(exchange.url)?.pathname.groups;
      if (params !== undefined && exchange.request.method === method) {
        await handle({ ...exchange, params });
        return;
      }
    }
    sendJson(exchange.response, 404, { error: 'There is nothing here.' });
  };
};

const createHandler = (origin: string, guard: Guard, options: HttpServerOptions) => {
  const route = createRouter(options.routes);
  return async (request: IncomingMessage, response: ServerResponse): Promise<void> => {
    const url = new URL(request.url ?? '/', origin);
    const refusal = guard.refuse(request);
    if (refusal !== 403 && url.pathname === '/open') {
      signIn(response, guard, url.searchParams.get('token'));
    } else if (refusal !== null) {
      sendText(response, refusal, REFUSALS[refusal]);
    } else if (url.pathname.startsWith('/api/')) {
      await route({ request, response, url });
    } else {
      await sendWebFile(response, options.webDir, url.pathname);
    }
  };
};

export const startHttpServer = async (options: HttpServerOptions): Promise<HttpServer> => {
  const server = createServer();
  server.listen(options.port, HOST);
  await once(server, 'listening');
  const origin = `http://${HOST}:${(server.address() as AddressInfo).port}`;
  const guard = createGuard(origin);
  const handle = createHandler(origin, guard, options);

  server.on('request', (request, response) => {
    for (const [name, value] of Object.entries(HEADERS)) response.setHeader(name, value);
    handle(request, response).catch((error: unknown) => {
      if (error instanceof Refusal) {
        sendJson(response, error.status, { error: error.message, fields: error.fields });
        return;
      }
      options.complain(String(error));
      if (response.headersSent) response.destroy();
      else sendJson(response, 500, { error: 'Leo could not answer. Its terminal says why.' });
    });
  });

  return {
    link: origin + guard.signInPath,
    close: async () => {
      server.close();
      server.closeAllConnections();
      await once(server, 'close');
    },
  };
};
