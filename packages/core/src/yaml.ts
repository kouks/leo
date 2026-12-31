import { parseDocument } from 'yaml';
import { z } from 'zod';

export const TEXT = z.string().min(1);

export const SLUG = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Expected a slug, like `your-review`');

/** Reads YAML from outside and checks its shape. The error names every field that is wrong. */
export const readYaml = <T>(text: string, schema: z.ZodType<T>): T => {
  // An unknown tag is only a warning to the parser, and `!!binary` would become a Buffer.
  const document = parseDocument(text, { resolveKnownTags: false });
  const [problem] = [...document.errors, ...document.warnings];
  if (problem !== undefined) throw problem;

  const result = schema.safeParse(document.toJS());
  if (!result.success) throw new Error(z.prettifyError(result.error));
  return result.data;
};
