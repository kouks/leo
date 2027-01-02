import { type Container, NO_RIGHTS } from './container';
import { docker } from './docker';
import { PROXY_IMAGE } from './image';
import { HOME_LABEL, nameOfLeo } from './labels';
import { removeLeftContainers } from './leftContainers';

/** The name of the proxy on the network, and its port. */
const PROXY = 'proxy';
const URL = `http://${PROXY}:8888`;

/** Puts a container on the network of its Leo. Most programs find the proxy by these variables. */
export const behindProxy = (home: string): Pick<Container, 'network' | 'env'> => ({
  network: nameOfLeo(home),
  env: { HTTPS_PROXY: URL, HTTP_PROXY: URL, NO_PROXY: 'localhost,127.0.0.1,::1' },
});

/** No way out, not even to this computer, which containers can reach on Docker's other networks. */
const CLOSED = ['--internal', '--opt', 'com.docker.network.bridge.gateway_mode_ipv4=isolated'];

/** Removes all containers of this Leo, and then its network. */
export const closeNetwork = async (home: string): Promise<void> => {
  await removeLeftContainers(home);
  const ids = await docker('network', 'ls', '--quiet', '--filter', `label=${HOME_LABEL}=${home}`);
  if (ids !== '') await docker('network', 'rm', ...ids.split('\n'));
};

/** Makes the network of this Leo, with the proxy on it as the only way out. */
export const openNetwork = async (home: string): Promise<void> => {
  await closeNetwork(home);
  const name = nameOfLeo(home);
  const label = ['--label', `${HOME_LABEL}=${home}`];
  await docker('network', 'create', ...CLOSED, ...label, name);
  const proxy = `${name}-proxy`;
  await docker(
    ...['create', '--name', proxy, ...label, '--pull', 'never', '--init', '--read-only'],
    ...[...NO_RIGHTS, '--memory', '128m', '--pids-limit', '300', '--restart', 'on-failure'],
    ...['--network', name, '--network-alias', PROXY, PROXY_IMAGE],
  );
  // Only the proxy is on a network with a way out too.
  await docker('network', 'connect', 'bridge', proxy);
  await docker('start', proxy);
};
