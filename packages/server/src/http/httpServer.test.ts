import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { text } from 'node:stream/consumers';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

import { type HttpServer, startHttpServer } from './httpServer';
import { sendJson } from './reply';
import { readJson } from './request';

const folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
const webDir = path.join(folder, 'dist');
const complaints: string[] = [];
let server: HttpServer;
let origin = '';
let cookie = '';

beforeAll(async () => {
  mkdirSync(path.join(webDir, 'assets'), { recursive: true });
  writeFileSync(path.join(webDir, 'index.html'), '<title>Leo</title>');
  writeFileSync(path.join(webDir, 'assets/app.js'), 'run()');
  writeFileSync(path.join(webDir, 'notes.txt'), 'not for the web');
  writeFileSync(path.join(folder, 'secret.js'), 'secret');
  server = await startHttpServer({
    port: 0,
    webDir,
    complain: (line) => complaints.push(line),
    routes: {
      '/api/jobs/:id': ({ response, params, url }) => {
        sendJson(response, 200, { id: params['id'], page: url.searchParams.get('page') });
      },
      'POST /api/jobs': async ({ request, response }) => {
        sendJson(response, 201, await readJson(request, z.strictObject({ name: z.string() })));
      },
      '/api/broken': () => {
        throw new Error('It broke');
      },
    },
  });
  ({ origin } = new URL(server.link));
  const { headers } = await fetch(server.link, { redirect: 'manual' });
  cookie = headers.get('set-cookie')?.split(';')[0] ?? '';
});
afterAll(async () => {
  await server.close();
  rmSync(folder, { recursive: true });
});

const ask = (target: string, headers: Record<string, string> = { cookie }, method = 'GET') =>
  fetch(origin + target, { method, headers, redirect: 'manual' });

describe('signing in', () => {
  it('trades the link’s token for a cookie and opens the dashboard', async () => {
    const response = await fetch(server.link, { redirect: 'manual' });
    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/');
    expect(response.headers.get('set-cookie')).toMatch(
      /^leo_\d+=[\w-]{43}; HttpOnly; SameSite=Strict; Path=\/$/,
    );
  });

  it.each(['/open', '/open?token=', '/open?token=wrong'])('refuses %s', async (link) => {
    const response = await ask(link, {});
    expect(response.status).toBe(401);
    expect(response.headers.get('set-cookie')).toBeNull();
  });
});

describe('a request to do something', () => {
  const post = (body: string, headers: Record<string, string> = {}) =>
    fetch(`${origin}/api/jobs`, {
      method: 'POST',
      headers: { cookie, origin, 'content-type': 'application/json', ...headers },
      body,
    });

  it('is read and answered', async () => {
    const response = await post('{"name":"CSV export"}');
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ name: 'CSV export' });
  });

  it.each([
    { name: 'no JSON', body: '{', status: 400, problem: 'That is not JSON.' },
    { name: 'the wrong JSON', body: '{"name":1}', status: 400, problem: 'expected string' },
    { name: 'too much', body: 'a'.repeat(1_000_001), status: 413, problem: 'That is too long.' },
  ])('is refused with $name, and Leo says nothing of it', async ({ body, status, problem }) => {
    const response = await post(body);
    expect(response.status).toBe(status);
    expect(((await response.json()) as { error: string }).error).toContain(problem);
    expect(complaints).toEqual([]);
  });

  it('is refused from a form, or a page that is not Leo’s', async () => {
    expect((await post('{"name":"a"}', { 'content-type': 'text/plain' })).status).toBe(415);
    expect((await post('{"name":"a"}', { origin: 'http://127.0.0.1:1' })).status).toBe(403);
    expect((await post('{"name":"a"}', { cookie: '' })).status).toBe(401);
  });
});

describe('the guard', () => {
  const foreign = 'http://127.0.0.1:1';

  it.each(['/api/jobs/1', '/api/nothing', '/', '/assets/app.js'])(
    'lets nobody at %s without the cookie',
    async (target) => {
      const [name] = cookie.split('=');
      expect((await ask(target, {})).status).toBe(401);
      expect((await ask(target, { cookie: `${name}=wrong` })).status).toBe(401);
      expect((await ask(target, { cookie: cookie.replace('_', '_1') })).status).toBe(401);
    },
  );

  it.each([
    ['GET', foreign],
    ['POST', foreign],
    ['GET', 'null'],
    // `localhost` is another origin than `127.0.0.1`, even on the same port.
    ['POST', 'http://localhost'],
  ])('refuses a %s from %s', async (method, other) => {
    expect((await ask('/api/jobs/1', { cookie, origin: other }, method)).status).toBe(403);
  });

  it('refuses a write that does not say where it is from', async () => {
    expect((await ask('/api/jobs/1', { cookie }, 'POST')).status).toBe(403);
  });

  it('refuses to sign a foreign page in', async () => {
    const link = server.link.slice(origin.length);
    expect((await ask(link, { origin: foreign })).status).toBe(403);
  });

  it('lets the UI in', async () => {
    expect((await ask('/api/jobs/1')).status).toBe(200);
    expect((await ask('/api/jobs/1', { cookie: `a=b; ${cookie}; c=d`, origin })).status).toBe(200);
  });

  it('keeps other pages from framing the UI', async () => {
    const policy = (await ask('/')).headers.get('content-security-policy');
    expect(policy).toContain("frame-ancestors 'none'");
  });
});

describe('the API', () => {
  it('passes the path and the query on', async () => {
    expect(await (await ask('/api/jobs/14?page=2')).json()).toEqual({ id: '14', page: '2' });
  });

  it.each([
    ['GET', '/api/nothing'],
    ['POST', '/api/jobs/1'],
  ])('answers %s %s with a 404', async (method, target) => {
    const response = await ask(target, { cookie, origin }, method);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'There is nothing here.' });
  });

  it('survives a route that throws, and says so in the terminal', async () => {
    const response = await ask('/api/broken');
    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain('It broke');
    expect(complaints).toEqual(['Error: It broke']);
    expect((await ask('/api/jobs/1')).status).toBe(200);
  });
});

describe('the web UI', () => {
  it.each(['/', '/jobs/14', '/nope'])('opens at %s', async (target) => {
    const response = await ask(target);
    expect(response.headers.get('content-type')).toBe('text/html; charset=utf-8');
    expect(await response.text()).toBe('<title>Leo</title>');
  });

  it('comes with its files', async () => {
    const response = await ask('/assets/app.js');
    expect(response.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(await response.text()).toBe('run()');
  });

  it.each(['/assets/gone.js', '/notes.txt'])('has no %s', async (target) => {
    expect((await ask(target)).status).toBe(404);
  });

  // `fetch` would tidy these paths up before sending them.
  it.each(['/../secret.js', '/%2e%2e/secret.js', '/..%2fsecret.js', '/assets/../../secret.js'])(
    'does not reach outside its folder with %s',
    async (target) => {
      const socket = connect(Number(new URL(origin).port), '127.0.0.1');
      const lines = [`GET ${target} HTTP/1.1`, 'Host: x', 'Connection: close', `Cookie: ${cookie}`];
      socket.write([...lines, '', ''].join('\r\n'));
      const answer = await text(socket);
      expect(answer).toMatch(/^HTTP\/1\.1 404/);
      expect(answer).not.toContain('secret');
    },
  );
});
