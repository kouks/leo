import { shortLine } from '@leo/core/shortLine';

/** A call into an integration, for the owner: "Linear: Search" with what was searched for. */
export const callLine = (
  service: string,
  name: string,
  input: Readonly<Record<string, unknown>>,
): { readonly text: string; readonly code?: string } => {
  const values = Object.values(input).map((value) =>
    typeof value === 'string' ? value : JSON.stringify(value),
  );
  const code = shortLine(values.join(', '));
  return { text: `${service}: ${name}`, ...(code !== '' && { code }) };
};
