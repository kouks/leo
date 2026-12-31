import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { openDatabase } from '@leo/core/database';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { cli } from './cli';

/** Runs `leo` with the words given. A printed line is split into columns, and loses its time. */
const leo = async (...args: readonly string[]) => {
  const printed: string[] = [];
  const complaints: string[] = [];
  const code = await cli(args, {
    print: (line) => printed.push(line),
    complain: (line) => complaints.push(line),
  });
  const lines = printed.map((line) => line.split(/ {2,}/));
  return { code, complaints, lines, moves: lines.map(([, , ...move]) => move.join(' ')) };
};

const HAPPY = [
  'spec round 1 ok -> build',
  'build round 1 ok -> checks',
  'checks round 1 pass -> review',
  'review round 1 ok -> evaluate',
  'evaluate round 1 sensitive -> your_review',
  'your_review round 1 approve -> open_pr',
  'open_pr round 1 ok -> watch_ci',
  'watch_ci round 1 pass -> done',
  'done',
];

describe('leo run', () => {
  it('prints each step and how the job ended', async () => {
    const { code, lines, moves } = await leo('run', 'implement-feature', '--fake', 'happy');
    expect(moves).toEqual(HAPPY);
    expect(lines[0]?.slice(0, 2)).toEqual([
      expect.stringMatching(/^[0-9a-f]{8}$/),
      expect.stringMatching(/^\d\d:\d\d:\d\d$/),
    ]);
    expect(code).toBe(0);
  });

  it.each([
    ['round-limit', 'build round 3 waiting has had all of its 3 rounds'],
    ['sensitive', 'your_review round 1 waiting needs your answer'],
  ])('says why %s stops', async (scenario, last) => {
    const { moves } = await leo('run', 'implement-feature', '--fake', scenario);
    expect(moves.at(-1)).toBe(last);
  });

  it.each([
    ['an unknown template', ['run', 'nope', '--fake', 'happy'], /"nope".*: implement-feature$/],
    [
      'an unknown scenario',
      ['run', 'implement-feature', '--fake', 'nope'],
      /"nope".*: happy, checks-fail, review-changes, round-limit, sensitive, ci-fail$/,
    ],
    ['no scenario', ['run', 'implement-feature'], /^Usage: [^]*happy, checks-fail/],
    ['no template', ['run', '--fake', 'happy'], /^Usage: /],
    ['another command', ['walk', 'implement-feature', '--fake', 'happy'], /^Usage: /],
    ['a word too many', ['run', 'implement-feature', 'x', '--fake', 'happy'], /^Usage: /],
    ['a port that is none', ['serve', '--port', '99999'], /^"99999" is not a port/],
    ['a port in words', ['serve', '--port', 'x'], /^"x" is not a port/],
    ['a word after serve', ['serve', 'x'], /'x'/],
    ['nothing at all', [], /^Usage: leo run [^]*leo serve/],
    ['an unknown flag', ['run', 'implement-feature', '--real'], /'--real'/],
  ])('refuses %s', async (_name, args, complaint) => {
    const { code, complaints, lines } = await leo(...args);
    expect(code).toBe(1);
    expect(complaints).toEqual([expect.stringMatching(complaint)]);
    expect(lines).toEqual([]);
  });
});

describe('leo run --db', () => {
  let folder = '';
  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'leo-'));
  });
  afterEach(() => {
    rmSync(folder, { recursive: true });
  });

  it('finishes a job that was cut off, beside the new one', async () => {
    const file = path.join(folder, 'leo.db');
    const again = () => leo('run', 'implement-feature', '--fake', 'happy', '--db', file);
    const first = await again();
    const db = openDatabase(file);
    db.exec(`delete from events where seq >
      (select seq from events where type = 'step_ended' and payload like '%"review"%')`);
    db.close();

    const { lines } = await again();
    const id = first.lines[0]?.[0];
    const movesOf = (own: boolean) =>
      lines.filter(([job]) => (job === id) === own).map(([, , ...move]) => move.join(' '));
    expect(movesOf(true)).toEqual(HAPPY.slice(4));
    expect(movesOf(false)).toEqual(HAPPY);
  });
});
