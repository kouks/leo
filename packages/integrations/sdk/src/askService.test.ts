import { once } from 'node:events';
import { createServer, type RequestListener } from 'node:http';
import type { AddressInfo } from 'node:net';

import { expect, it, onTestFinished, vi } from 'vitest';

import { askService } from './askService';

const serve = async (listener: RequestListener): Promise<string> => {
  const server = createServer(listener).listen(0, '127.0.0.1');
  await once(server, 'listening');
  onTestFinished(() => {
    server.closeAllConnections();
    server.close();
  });
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
};

const ABOUT = { service: 'Wiki', headers: { authorization: 'tok_1' } };
const CONTEXT = { signal: new AbortController().signal };

it('sends what there is to send as JSON, and reads the answer whatever its status', async () => {
  const url = await serve((request, response) => {
    void request.toArray().then((sent: readonly Buffer[]) => {
      const { method, headers } = request;
      const heard = { method, token: headers.authorization, sent: Buffer.concat(sent).toString() };
      response.writeHead(403, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify(heard));
    });
  });
  expect(await askService(CONTEXT, { ...ABOUT, url, body: { a: 1 } })).toEqual({
    status: 403,
    body: { method: 'POST', token: 'tok_1', sent: '{"a":1}' },
  });
  expect(await askService(CONTEXT, { ...ABOUT, url })).toEqual({
    status: 403,
    body: { method: 'GET', token: 'tok_1', sent: '' },
  });
});

it('reads no page that is not JSON', async () => {
  const url = await serve((_, response) => {
    response.writeHead(502, { 'content-type': 'text/html' }).end('<h1>Bad gateway</h1>');
  });
  expect(await askService(CONTEXT, { ...ABOUT, url })).toEqual({ status: 502, body: null });
});

it('never takes the token to where a redirect leads', async () => {
  const elsewhere = vi.fn<RequestListener>((_, response) => response.end());
  const location = await serve(elsewhere);
  const url = await serve((_, response) => response.writeHead(307, { location }).end());
  await expect(askService(CONTEXT, { ...ABOUT, url })).rejects.toThrow('Wiki cannot be reached');
  expect(elsewhere).not.toHaveBeenCalled();
});

it('says when there is nobody', async () => {
  const url = 'http://127.0.0.1:1/';
  await expect(askService(CONTEXT, { ...ABOUT, url })).rejects.toThrow('Wiki cannot be reached');
});

it('ends when it is given up on, with the reason', async () => {
  const url = await serve(() => undefined);
  const signal = AbortSignal.timeout(20);
  await expect(askService({ signal }, { ...ABOUT, url })).rejects.toMatchObject({
    name: 'TimeoutError',
  });
});
