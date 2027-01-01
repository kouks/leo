import type { ChangedFile, DiffLine, JobDiff } from '@leo/core/api';
import type { ChangeCount } from '@leo/core/executor';

/** What git wrote. It is not whole if there was more of it than Leo reads. */
export type GitOutput = { readonly text: string; readonly isWhole: boolean };

/** The same diff, as `git diff` writes it with each of these options. */
export type GitDiff = {
  /** With `-z --no-abbrev`. */
  readonly raw: GitOutput;
  /** With `-z`. */
  readonly numstat: GitOutput;
  /** With `--full-index`. */
  readonly patch: GitOutput;
};

const MAX_FILES = 1000;
/** In characters of the patch: some 2,500 lines in one file, and ten such files. */
const MAX_FILE = 100_000;
const MAX_PATCH = 1_000_000;

/** `:<mode> <mode> <blob> <blob> M␀path␀`, or `R90␀old path␀path␀`. Only NUL cannot be in a path. */
const RAW = /:\d+ \d+ (\w+) (\w+) (?:([ADMT])|R\d+\0([^\0]+))\0([^\0]+)\0/gy;
/** `12␉3␉path␀`, or `12␉3␉␀old path␀path␀`. Binary files have `-` for numbers. */
const NUMSTAT = /(\d+|-)\t(\d+|-)\t(?:\0[^\0]+\0)?[^\0]+\0/gy;

const STATUS: Readonly<Record<string, ChangedFile['status']>> = {
  A: 'added',
  D: 'deleted',
  M: 'modified',
  T: 'modified',
};

const KINDS: Readonly<Record<string, DiffLine['kind']>> = {
  ' ': 'context',
  '+': 'add',
  '-': 'delete',
};

/** One `@@` part of a patch, from after that first mark. */
export const readHunk = (hunk: string): readonly DiffLine[] => {
  const [range = '', ...lines] = hunk.split('\n');
  const [, before, after] = /^-(\d+)\S* \+(\d+)/.exec(range) ?? [];
  let old = Number(before);
  let next = Number(after);
  return lines.flatMap((line) => {
    // What is left is the end of the patch, or git's note that the file has no last line break.
    const kind = KINDS[line.charAt(0)];
    if (kind === undefined) return [];
    const numbers = { old: kind === 'add' ? null : old, new: kind === 'delete' ? null : next };
    if (kind !== 'add') old += 1;
    if (kind !== 'delete') next += 1;
    return { kind, ...numbers, text: line.slice(1) };
  });
};

const readHunks = (section: string): ChangedFile['hunks'] => {
  const [head = '', ...hunks] = section.split('\n@@ ');
  return head.includes('\nBinary files ') ? null : hunks.map(readHunk);
};

/**
 * Each file's part of the patch, by its blobs before and after. Two files with the same blobs have
 * the same hunks. In a patch, every line of a file begins with a space, `+`, `-` or `\`, so a file
 * cannot pass for the head of another.
 */
const sectionsOf = ({ text, isWhole }: GitOutput): ReadonlyMap<string, string> => {
  const sections = `\n${text}`.split('\ndiff --git ').slice(1);
  if (!isWhole) sections.pop();
  return new Map(
    sections.map((section) => [/\nindex (\w+\.\.\w+)/.exec(section)?.[1] ?? '', section]),
  );
};

type Change = {
  readonly file: Pick<ChangedFile, 'path' | 'oldPath' | 'status'>;
  /** Its blobs before and after, as the patch has them. Null when they are the same. */
  readonly blobs: string | null;
};

const readRaw = ([, before, after, letter, oldPath, path = '']: RegExpExecArray): Change => ({
  file: {
    path,
    ...(oldPath !== undefined && { oldPath }),
    status: STATUS[letter ?? ''] ?? 'renamed',
  },
  blobs: before === after ? null : `${before}..${after}`,
});

const countOf = (number: string | undefined): number | null =>
  number === undefined || number === '-' ? null : Number(number);

/** Reads ` 3 files changed, 12 insertions(+), 1 deletion(-)`. What is zero may be left out. */
export const readCount = (shortstat: string): ChangeCount => {
  const numberOf = (word: RegExp) => Number(word.exec(shortstat)?.[1] ?? 0);
  return {
    files: numberOf(/(\d+) file/),
    added: numberOf(/(\d+) insertion/),
    removed: numberOf(/(\d+) deletion/),
  };
};

/** Puts a diff together from what git wrote about it, up to a size that a page can show. */
export const readDiff = ({ raw, numstat, patch }: GitDiff): JobDiff => {
  const changes = [...raw.text.matchAll(RAW)].map(readRaw);
  const numbers = [...numstat.text.matchAll(NUMSTAT)];
  const sections = sectionsOf(patch);
  let room = MAX_PATCH;
  let isCut = changes.length > MAX_FILES || !patch.isWhole;

  const hunksOf = (blobs: string | null): ChangedFile['hunks'] => {
    // Renamed, or only its mode changed.
    if (blobs === null) return [];
    const section = sections.get(blobs);
    if (section === undefined || section.length > MAX_FILE) return null;
    if (section.length > room) {
      isCut = true;
      return null;
    }
    room -= section.length;
    return readHunks(section);
  };

  const files = changes.slice(0, MAX_FILES).map(({ file, blobs }, index): ChangedFile => ({
    ...file,
    added: countOf(numbers[index]?.[1]),
    removed: countOf(numbers[index]?.[2]),
    hunks: hunksOf(blobs),
  }));
  return { files, isCut };
};
