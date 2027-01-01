import { readFile } from 'node:fs/promises';
import type { ServerResponse } from 'node:http';
import path from 'node:path';

import { sendText } from './reply';

const TYPES: Readonly<Record<string, string>> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

/** Sends the built web UI. Every address without an extension is a page, and they share one file. */
export const sendWebFile = async (response: ServerResponse, dir: string, pathname: string) => {
  const isPage = path.extname(pathname) === '';
  // The path comes from a `URL`, which has no `..` left in it, and it is never decoded.
  const file = path.join(dir, isPage ? 'index.html' : pathname);
  const type = TYPES[path.extname(file)];
  const body = type === undefined ? null : await readFile(file).catch(() => null);
  if (body !== null) response.writeHead(200, { 'content-type': type }).end(body);
  else sendText(response, 404, isPage ? 'Build the web UI first: pnpm build' : 'No such file.');
};
