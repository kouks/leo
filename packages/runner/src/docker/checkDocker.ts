import { docker } from './docker';
import { AGENT_IMAGE, IMAGE_FOLDERS, imageVersion, PROXY_IMAGE, VERSION_LABEL } from './image';

const NO_DOCKER =
  'Leo runs agents in Docker, and cannot reach it. Start Docker, or pass --no-docker to run them on this computer with your own rights.';
const OLD_IMAGE =
  "Docker's images for Leo are missing or out of date. Run `pnpm docker:build`, and start Leo again.";

/** The first that can make a network with no way to the computer it runs on. */
const MIN_VERSION = 28;

/** An error whose message is for the owner. */
export const dockerProblem = (message: string, cause?: unknown) =>
  Object.assign(new Error(message, { cause }), { code: 'ERR_DOCKER' });

const versionOf = async (image: string): Promise<string | null> => {
  const format = `{{index .Config.Labels "${VERSION_LABEL}"}}`;
  return docker('image', 'inspect', '--format', format, image).catch(() => null);
};

/** Throws if no agent could start. The message is for the owner, under the code `ERR_DOCKER`. */
export const checkDocker = async (agentImage: string): Promise<void> => {
  const version = await docker('version', '--format', '{{.Server.Version}}').catch(
    (error: unknown) => {
      throw dockerProblem(NO_DOCKER, error);
    },
  );
  if (Number.parseInt(version, 10) < MIN_VERSION) {
    throw dockerProblem(`Leo needs Docker ${MIN_VERSION} or newer. This one is ${version}.`);
  }
  const images = [
    [agentImage, IMAGE_FOLDERS[AGENT_IMAGE]],
    [PROXY_IMAGE, IMAGE_FOLDERS[PROXY_IMAGE]],
  ] as const;
  for (const [image, folder] of images) {
    if ((await versionOf(image)) !== imageVersion(folder)) throw dockerProblem(OLD_IMAGE);
  }
};
