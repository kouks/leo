import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { type AddressInfo, createServer } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { Container } from './container';
import { docker, runInside } from './docker';
import { AGENT_IMAGE } from './image';
import { HOME_LABEL } from './labels';
import { behindProxy, closeNetwork, openNetwork } from './network';

const HOME = `/nowhere/${randomUUID()}`;
const CONTAINER = {
  ...{ image: AGENT_IMAGE, labels: { [HOME_LABEL]: HOME }, volumes: {} },
  ...behindProxy(HOME),
};

/** Tries each way out, and says what came of it. */
const PROBE = `
const http = require('node:http');
const net = require('node:net');
const dns = require('node:dns/promises');
const proxy = new URL(process.env.HTTPS_PROXY);
const ask = (options) => new Promise((resolve) => {
  const request = http.request({ host: proxy.hostname, port: proxy.port, ...options });
  const end = ({ statusCode }) => { resolve(statusCode); request.destroy(); };
  request.on('connect', end).on('response', end).on('error', (error) => resolve(error.code)).end();
});
const ways = {
  through: (path) => ask({ method: 'CONNECT', path }),
  plain: (host) => ask({ path: 'http://' + host + '/' }),
  direct: (address) => new Promise((resolve) => {
    const [host, port] = address.split(':');
    const socket = net.connect({ host, port, timeout: 3000 });
    const end = (word) => () => { resolve(word); socket.destroy(); };
    socket.on('connect', end('open')).on('error', end('shut')).on('timeout', end('shut'));
  }),
  dns: (host) => dns.resolve4(host).then(() => 'known', () => 'unknown'),
};
Promise.all(process.argv.slice(1).map((way) => {
  const [kind, target] = way.split(' ');
  return ways[kind](target).then((found) => way + ' ' + found);
})).then((all) => console.log(all.join('\\n')));
`;

const probe = async (container: Container, ...ways: readonly string[]) =>
  (await runInside(container, ['node', '-e', PROBE, ...ways])).trim().split('\n');

/** Whatever else runs here: the computer as containers see it on Docker's usual network. */
const thisComputer = () =>
  docker('network', 'inspect', 'bridge', '--format', '{{(index .IPAM.Config 0).Gateway}}');

beforeAll(() => openNetwork(HOME));
afterAll(() => closeNetwork(HOME));

describe("the network of a job's containers", () => {
  it('leads to the hosts on the list, and only over HTTPS', async () => {
    const ways = ['through api.anthropic.com:443', 'through registry.npmjs.org:443'];
    expect(await probe(CONTAINER, ...ways)).toEqual(ways.map((way) => `${way} 200`));
    expect(await probe(CONTAINER, 'through api.anthropic.com:22')).toEqual([
      'through api.anthropic.com:22 403',
    ]);
    const installed = await runInside(CONTAINER, ['npm', 'view', 'left-pad', 'version']);
    expect(installed).toBe('1.3.0\n');
  });

  it('leads nowhere else through the proxy', async () => {
    const ways = [
      'through example.com:443',
      // Names that only look like one on the list.
      'through api.anthropic.com.example.com:443',
      'through evil-api.anthropic.com:443',
      'through 1.1.1.1:443',
      `through ${await thisComputer()}:443`,
      'plain example.com',
    ];
    expect(await probe(CONTAINER, ...ways)).toEqual(ways.map((way) => `${way} 403`));
  });

  it('has no way around the proxy', async () => {
    // Something on this computer that listens to everyone.
    const server = createServer((socket) => socket.end()).listen(0, '0.0.0.0');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;
    try {
      const own = await docker(
        ...['network', 'inspect', CONTAINER.network],
        ...['--format', '{{(index .IPAM.Config 0).Subnet}}'],
      );
      const gateways = [await thisComputer(), own.replace(/\.0\/\d+$/, '.1')];
      const direct = gateways.map((gateway) => `direct ${gateway}:${port}`);
      // A lookup of a name could carry a message out.
      const ways = [...direct, 'direct 1.1.1.1:443', 'dns example.com'];
      expect(await probe(CONTAINER, ...ways)).toEqual([
        ...ways.slice(0, 3).map((way) => `${way} shut`),
        'dns example.com unknown',
      ]);
      // On Docker's usual network they are open.
      const usual = [...ways.slice(0, 1), ...ways.slice(2)];
      expect(await probe({ ...CONTAINER, network: 'bridge' }, ...usual)).toEqual([
        ...usual.slice(0, 2).map((way) => `${way} open`),
        'dns example.com known',
      ]);
    } finally {
      server.close();
    }
  });

  it('is opened anew over one that was left, and gone once closed', async () => {
    await openNetwork(HOME);
    const left = async () => {
      const ofHome = ['--quiet', '--filter', `label=${HOME_LABEL}=${HOME}`];
      const kinds = [
        ['ps', '--all'],
        ['network', 'ls'],
      ];
      return Promise.all(kinds.map((kind) => docker(...kind, ...ofHome)));
    };
    expect(await left()).not.toContain('');
    await closeNetwork(HOME);
    expect(await left()).toEqual(['', '']);
  });
});
