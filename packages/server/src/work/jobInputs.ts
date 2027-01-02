import path from 'node:path';

import type { NewJob } from '@leo/core/newJob';
import { must } from '@leo/core/assert';
import type { FoundInput, ResolvedInput } from '@leo/core/integration';
import type { Job } from '@leo/core/job';
import type { Template, TemplateInput } from '@leo/core/template';

import { REPOSITORY } from '../api/jobSummary';
import type { Locate } from '../git/jobClones';
import { Refusal } from '../http/request';
import type { Registry } from '../integrations/registry';

type Integrations = Pick<Registry, 'open'>;

/** Its fields say what is wrong. */
export const PROBLEM = 'Check what the job is given';

const MAX_FOUND = 20;

/** `linear.ticket`, of an integration that is on. */
const openType = (integrations: Integrations, id: string) => {
  const { integration, call } = integrations.open(id.split('.')[0] ?? '');
  const type = integration.inputs.find((each) => each.id === id);
  if (type === undefined) throw new Refusal(404, `${integration.name} has no input "${id}"`);
  return { service: integration.name, type, call };
};

/** A full path is a repository on this computer, and anything else one of GitHub's. */
export const locateWith =
  (integrations: Integrations): Locate =>
  async (repository) => {
    if (path.isAbsolute(repository)) return repository;
    const { service, type, call } = openType(integrations, REPOSITORY);
    const gitSource = must(type.gitSource, `${service} gives Leo no clones`);
    return call((context) => gitSource(repository, context));
  };

/** What a reference stands for. Throws a `Refusal` if it stands for nothing. */
export const findInput = async (
  integrations: Integrations,
  id: string,
  ref: string,
): Promise<FoundInput> => {
  const { service, type, call } = openType(integrations, id);
  const found = await call((context) => type.resolve(ref, context));
  if (found !== null) return found;
  throw new Refusal(404, `${service} has no ${type.name.toLowerCase()} "${ref}"`);
};

/** A few that fit the owner's words, best first. */
export const searchInputs = async (
  integrations: Integrations,
  id: string,
  query: string,
): Promise<readonly FoundInput[]> => {
  const { type, call } = openType(integrations, id);
  return (await call((context) => type.search(query, context))).slice(0, MAX_FOUND);
};

/** Says at the top what it is a copy of. The agents' task tells them how to take such a file. */
const headed = (what: string, { title, url }: FoundInput, text: string): string =>
  [
    `# ${title.replaceAll(/\s+/g, ' ')}`,
    `> Copied from ${[what, url].filter(Boolean).join(', ')}`,
    `${text.trim()}\n`,
  ].join('\n\n');

/** Finds it, with a copy of what it says now. */
const copyInput = async (
  integrations: Integrations,
  id: string,
  ref: string,
): Promise<ResolvedInput> => {
  const { service, type, call } = openType(integrations, id);
  const found = await findInput(integrations, id, ref);
  const { snapshot } = type;
  if (snapshot === undefined) return found;
  const text = await call((context) => snapshot(found, context));
  const what = `${service}, ${type.name.toLowerCase()} ${found.ref}`;
  return { ...found, markdown: headed(what, found, text) };
};

const countProblem = (
  { required = false, many = false }: TemplateInput,
  count: number,
): string | null => {
  if (required && count === 0) return 'Fill this in';
  return !many && count > 1 ? 'This takes only one' : null;
};

/**
 * Copies all that a job is given, so that every step reads the same. Throws a `Refusal` with what
 * is wrong, by the input's name.
 */
export const takeInputs = async (
  integrations: Integrations,
  { inputs }: Pick<Template, 'inputs'>,
  given: NewJob['inputs'],
): Promise<Job['inputs']> => {
  const problems = new Map(
    Object.keys(given)
      .filter((name) => !Object.hasOwn(inputs, name))
      .map((name) => [name, 'The template has no such input']),
  );
  const take = async (name: string, input: TemplateInput) => {
    const refs = given[name] ?? [];
    const problem = countProblem(input, refs.length);
    if (problem !== null) throw new Refusal(400, problem);
    return Promise.all(refs.map((ref) => copyInput(integrations, input.type, ref)));
  };
  const taken: Record<string, readonly ResolvedInput[]> = {};
  await Promise.all(
    Object.entries(inputs).map(async ([name, input]) => {
      try {
        taken[name] = await take(name, input);
      } catch (error) {
        if (!(error instanceof Refusal)) throw error;
        problems.set(name, error.message);
      }
    }),
  );
  if (problems.size === 0) return taken;
  throw new Refusal(400, PROBLEM, Object.fromEntries(problems));
};
