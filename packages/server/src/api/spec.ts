import type { Spec, SpecBlock } from '@leo/core/api';
import type { LoggedEvent } from '@leo/core/eventLog';

const HEADING = /^#+\s+/;
const POINT = /^\s*(?:[-*]|\d+\.)\s+/;

/** Where one block ends and the next one begins: an empty line, or before a point of a list. */
const BETWEEN = /\n\s*\n|\n(?=\s*(?:[-*]|\d+\.)\s)/;

/** A block's text on one line, without the marks for bold. */
const textOf = (block: string): string =>
  block
    .trim()
    .replace(/\s*\n\s*/g, ' ')
    .replaceAll('**', '');

const proseOf = (markdown: string): readonly SpecBlock[] =>
  markdown
    // A heading is a block of its own, whatever comes next.
    .replace(/^#.*$/gm, '\n$&\n')
    .split(BETWEEN)
    .filter((block) => block.trim() !== '')
    .map((block): SpecBlock => {
      const text = block.replace(/^\n+/, '');
      if (HEADING.test(text)) return { kind: 'heading', text: textOf(text.replace(HEADING, '')) };
      return POINT.test(text)
        ? { kind: 'points', points: [textOf(text.replace(POINT, ''))] }
        : { kind: 'text', text: textOf(text) };
    });

/** Puts the points of a list together. */
const joined = (blocks: readonly SpecBlock[]): Spec =>
  blocks.reduce<readonly SpecBlock[]>((before, block) => {
    const last = before.at(-1);
    return block.kind === 'points' && last?.kind === 'points'
      ? [...before.slice(0, -1), { ...last, points: [...last.points, ...block.points] }]
      : [...before, block];
  }, []);

/** Reads the Markdown that specs are made of. Its title says what the page's own says already. */
const readSpec = (markdown: string): Spec =>
  joined(
    markdown
      .replace(/^\s*# .*/, '')
      .split(/^```.*$/m)
      // Between two fences is code.
      .flatMap((part, index) =>
        index % 2 === 0 ? proseOf(part) : [{ kind: 'code', text: part.trim() } as const],
      ),
  );

/** The spec, when the event is the end of the step that wrote it. */
export const specOf = (event: LoggedEvent): Spec | null =>
  event.type === 'step_ended' && event.spec !== undefined ? readSpec(event.spec) : null;
