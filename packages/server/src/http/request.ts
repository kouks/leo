import type { IncomingMessage } from 'node:http';

import type { Problem } from '@leo/core/problem';
import { z } from 'zod';

const MAX_BYTES = 1_000_000;

/** What was asked cannot be done, in words for whoever asked. */
export class Refusal extends Error {
  readonly status: 400 | 404 | 409 | 413 | 415;
  readonly fields: Problem['fields'];

  constructor(status: Refusal['status'], message: string, fields?: Problem['fields']) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const readText = async (request: IncomingMessage): Promise<string> => {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Refusal(413, 'That is too long.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
};

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    throw new Refusal(400, 'That is not JSON.');
  }
};

/** What is wrong with each field, by its own name: `inputs.ticket.0` is about `ticket`. */
const fieldsOf = ({ issues }: z.ZodError): Problem['fields'] => {
  const about = issues.flatMap(({ path, message }) => {
    const name = path.findLast((part) => typeof part === 'string');
    return name === undefined ? [] : [[name, message] as const];
  });
  return about.length === 0 ? undefined : Object.fromEntries(about);
};

/** Reads a request's JSON. Throws a `Refusal` that says what is wrong with it. */
export const readJson = async <T>(request: IncomingMessage, schema: z.ZodType<T>): Promise<T> => {
  if (request.headers['content-type'] !== 'application/json') {
    throw new Refusal(415, 'Send JSON.');
  }
  const result = schema.safeParse(parse(await readText(request)));
  if (!result.success) {
    throw new Refusal(400, z.prettifyError(result.error), fieldsOf(result.error));
  }
  return result.data;
};
