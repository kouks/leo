#!/usr/bin/env node
/**
 * Stands in for the GitHub CLI, as `bin/gh`. It knows one repository, `acme/toy`, which is the toy
 * repository beside Leo's data.
 */
import path from 'node:path';

const [topic = '', verb = '', name = ''] = process.argv.slice(2);
const { GH_TOKEN, LEO_HOME = '' } = process.env;

const fail = (problem: string): never => {
  process.stderr.write(`${problem}\n`);
  process.exit(1);
};

const TOY = {
  nameWithOwner: 'acme/toy',
  url: `file://${path.resolve(LEO_HOME, '../toy')}`,
  description: 'Adds numbers.',
  visibility: 'PRIVATE',
  defaultBranchRef: { name: 'main' },
  primaryLanguage: { name: 'JavaScript' },
};

if (GH_TOKEN !== undefined && GH_TOKEN !== 'ghp_right') fail('gh: Bad credentials (HTTP 401)');

const ANSWERS: Readonly<Record<string, () => string>> = {
  'api user': () => 'ada',
  'repo list': () => JSON.stringify([TOY]),
  'repo view': () =>
    name.toLowerCase() === TOY.nameWithOwner
      ? JSON.stringify(TOY)
      : fail(`GraphQL: Could not resolve to a Repository with the name '${name}'. (repository)`),
};
const answer = ANSWERS[`${topic} ${verb}`] ?? (() => fail(`Not expected: ${topic} ${verb}`));
process.stdout.write(answer());
