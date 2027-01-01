import path from 'node:path';

import type { SDKAssistantMessage, SDKMessage } from '@anthropic-ai/claude-agent-sdk';
import type { StepReport } from '@leo/core/executor';

import type { Workspace } from './workspace';

type Line = Extract<StepReport, { readonly type: 'output' }>;
type Block = SDKAssistantMessage['message']['content'][number];
type Folders = Pick<Workspace, 'dir' | 'inputs'>;

/** What each tool does, and the part of its input that says to what. Others get no line. */
const TOOLS: Readonly<Record<string, { readonly text: string; readonly about: string }>> = {
  Read: { text: 'Read', about: 'file_path' },
  Edit: { text: 'Edited', about: 'file_path' },
  Write: { text: 'Wrote', about: 'file_path' },
  Bash: { text: 'Running', about: 'command' },
  Grep: { text: 'Searched for', about: 'pattern' },
  Glob: { text: 'Searched for', about: 'pattern' },
};

const MAX_LENGTH = 160;

/** The first line, cut if it is long. */
const short = (text: string): string => {
  const [line = ''] = text.trim().split('\n');
  return line.length > MAX_LENGTH ? `${line.slice(0, MAX_LENGTH).trimEnd()}…` : line;
};

/** Puts paths as they are from the clone. Those in the inputs folder go by their names. */
const fromClone = (text: string, { dir, inputs }: Folders): string =>
  text
    .replaceAll(`${inputs}/`, '')
    .replaceAll(`${dir}/`, '')
    .replaceAll(dir, '.')
    .replaceAll(path.dirname(dir), '..');

const toolLine = (name: string, input: unknown): Line | null => {
  const tool = TOOLS[name];
  if (tool === undefined) return null;
  const about = (input as Readonly<Record<string, unknown>> | null)?.[tool.about];
  return typeof about === 'string' ? { type: 'output', text: tool.text, code: about } : null;
};

/** What an agent thinks gets no line, as it can be long. */
const lineOf = (block: Block): Line | null => {
  if (block.type === 'text' && block.text.trim() !== '')
    return { type: 'output', text: block.text };
  return block.type === 'tool_use' ? toolLine(block.name, block.input) : null;
};

/** What a message of a session says to the owner. Most say nothing. */
export const linesOf = (message: SDKMessage, folders: Folders): readonly Line[] => {
  if (message.type === 'system' && message.subtype === 'permission_denied') {
    return [{ type: 'output', text: 'That was not allowed' }];
  }
  if (message.type !== 'assistant') return [];
  return message.message.content
    .flatMap((block) => lineOf(block) ?? [])
    .map(({ type, text, code }) => ({
      type,
      text: short(fromClone(text, folders)),
      ...(code !== undefined && { code: short(fromClone(code, folders)) }),
    }));
};

/** Keeps an agent's activity short: files read in a row make one line, and no line comes twice. */
export const createActivity = (folders: Folders) => {
  const read = new Set<string>();
  let last = '';

  const readLine = (): readonly Line[] => {
    const [file, ...others] = read;
    read.clear();
    if (file === undefined) return [];
    return others.length === 0
      ? [{ type: 'output', text: 'Read', code: file }]
      : [{ type: 'output', text: `Read ${others.length + 1} files` }];
  };
  const add = (line: Line): readonly Line[] => {
    if (line.text === 'Read' && line.code !== undefined) {
      read.add(line.code);
      return [];
    }
    return [...readLine(), line];
  };
  const isNew = ({ text, code = '' }: Line): boolean => {
    const before = last;
    last = `${text} ${code}`;
    return last !== before;
  };

  return {
    /** The lines that a message adds. */
    take: (message: SDKMessage): readonly Line[] =>
      linesOf(message, folders).flatMap(add).filter(isNew),
    /** What is left once the session is over. */
    rest: (): readonly Line[] => readLine().filter(isNew),
  };
};
