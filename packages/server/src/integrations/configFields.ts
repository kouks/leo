import type { ConfigField } from '@leo/core/integrationApi';
import type { Integration } from '@leo/core/integration';
import type { IntegrationSetting } from '@leo/core/integrationSettings';
import { z } from 'zod';

type Config = IntegrationSetting['config'];

/** What is wrong with a config, by the name of the field. */
export type FieldProblems = Readonly<Record<string, string>>;

const FIELD = z.object({
  title: z.string(),
  format: z.string().optional(),
  enum: z.array(z.string()).optional(),
});

const kindOf = ({ format, enum: choices }: z.output<typeof FIELD>): ConfigField['kind'] => {
  if (choices !== undefined) return 'choice';
  return format === 'password' ? 'secret' : 'text';
};

/** Each token and setting, and what Leo has for it. A secret is never in there. */
export const fieldsOf = (
  { configSchema }: Pick<Integration, 'configSchema'>,
  config: Config,
): readonly ConfigField[] => {
  const { properties = {}, required = [] } = z.toJSONSchema(configSchema, { io: 'input' });
  return Object.entries(properties).map(([name, property]) => {
    const field = FIELD.parse(property);
    const kind = kindOf(field);
    const stored = config[name];
    return {
      name,
      label: field.title,
      kind,
      choices: field.enum ?? [],
      isRequired: required.includes(name),
      isStored: stored !== undefined,
      value: kind === 'secret' || typeof stored !== 'string' ? null : stored,
    };
  });
};

const problemsIn = ({ issues }: z.ZodError): FieldProblems =>
  Object.fromEntries(
    issues.flatMap((issue) =>
      (issue.code === 'unrecognized_keys' ? issue.keys : [String(issue.path[0])]).map((name) => [
        name,
        issue.message,
      ]),
    ),
  );

/** The stored config with what the owner sent: an empty text clears a field, and none keeps it. */
export const readConfig = (
  { configSchema }: Pick<Integration, 'configSchema'>,
  stored: Config,
  sent: Readonly<Record<string, string>>,
): { readonly config: Config } | { readonly problems: FieldProblems } => {
  const merged = Object.entries({ ...stored, ...sent }).filter(([, value]) => value !== '');
  const result = configSchema.safeParse(Object.fromEntries(merged));
  return result.success ? { config: result.data } : { problems: problemsIn(result.error) };
};
