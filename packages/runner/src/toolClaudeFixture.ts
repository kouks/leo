#!/usr/bin/env node
/**
 * Stands in for Claude Code, as the Agent SDK starts it and speaks to it: looks at the tools that
 * Leo runs for it, makes the calls that its task lists in JSON, and ends with all that it saw.
 */
import { createInterface } from 'node:readline';

type Call = { readonly server: string; readonly tool?: string; readonly input?: unknown };
type Line = {
  readonly type: string;
  readonly request_id?: string;
  readonly message?: { readonly content: string };
  readonly response?: {
    readonly request_id: string;
    readonly response: { readonly mcp_response: { readonly result: unknown } };
  };
};

const say = (message: Readonly<Record<string, unknown>>) => {
  process.stdout.write(`${JSON.stringify(message)}\n`);
};

const waiting = new Map<string, (result: unknown) => void>();

const send = (server_name: string, method: string, params: object): Promise<unknown> => {
  const id = waiting.size + 1;
  const { promise, resolve } = Promise.withResolvers<unknown>();
  waiting.set(String(id), resolve);
  const message = { jsonrpc: '2.0', id, method, params };
  const request = { subtype: 'mcp_message', server_name, message };
  say({ type: 'control_request', request_id: String(id), request });
  return promise;
};

const HELLO = {
  protocolVersion: '2025-06-18',
  capabilities: {},
  clientInfo: { name: 'fake', version: '1' },
};

/** Without a tool, it asks what there is. */
const make = async ({ server, tool, input }: Call): Promise<unknown> => {
  await send(server, 'initialize', HELLO);
  if (tool === undefined) return send(server, 'tools/list', {});
  return send(server, 'tools/call', { name: tool, arguments: input });
};

const work = async (task: string) => {
  const calls = JSON.parse(/^\[\{.*\}\]$/m.exec(task)?.[0] ?? '[]') as readonly Call[];
  const results: unknown[] = [];
  for (const call of calls) results.push(await make(call));
  const summary = JSON.stringify({ results, argv: process.argv, env: process.env });
  const answer = { structured_output: { outcome: 'ok', summary }, modelUsage: {} };
  say({ type: 'result', subtype: 'success', is_error: false, session_id: 'fake', ...answer });
};

for await (const line of createInterface(process.stdin)) {
  const { type, request_id, response, message } = JSON.parse(line) as Line;
  if (type === 'control_request') {
    say({ type: 'control_response', response: { subtype: 'success', request_id, response: {} } });
  }
  if (response !== undefined) {
    waiting.get(response.request_id)?.(response.response.mcp_response.result);
  }
  if (message !== undefined) void work(message.content);
}
