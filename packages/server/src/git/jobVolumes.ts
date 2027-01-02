import type { Container } from '@leo/runner/docker/container';
import { HOME_LABEL, JOB_LABEL, nameOfLeo } from '@leo/runner/docker/labels';
import { behindProxy } from '@leo/runner/docker/network';
import type { Containers } from '@leo/runner/workspace';

/** Where a container has the files of its job. */
const WORK = '/work';
export const CLONE = `${WORK}/clone`;
export const INPUTS = `${WORK}/inputs`;
export const SESSIONS = '/claude';

export type JobVolumesOptions = { readonly dataDir: string; readonly image: string };

/** The two volumes of a job. One has the clone and the inputs, the other its agents' sessions. */
export type JobVolumes = {
  readonly names: readonly [work: string, sessions: string];
  /** Whose they are, so that Leo finds them again. */
  readonly labels: Container['labels'];
  /** What Leo's own small programs run in. They need no network. */
  readonly helper: Container;
  /** What the steps of the job run in. */
  readonly containers: Containers;
};

/** The volumes of a job. Every Leo counts its jobs from 1, so their names have its own in it. */
export const jobVolumes = ({ dataDir, image }: JobVolumesOptions, jobId: string): JobVolumes => {
  const work = `${nameOfLeo(dataDir)}-${jobId}`;
  const sessions = `${work}-claude`;
  const labels = { [HOME_LABEL]: dataDir, [JOB_LABEL]: jobId };
  const helper: Container = { image, labels, volumes: { [work]: WORK }, network: 'none' };
  const script: Container = { ...helper, ...behindProxy(dataDir) };
  const agent: Container = { ...script, volumes: { ...script.volumes, [sessions]: SESSIONS } };
  return { names: [work, sessions], labels, helper, containers: { agent, script } };
};
