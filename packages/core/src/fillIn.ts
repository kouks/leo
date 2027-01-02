/** What parameters can refer to: names, each with a value or with more names. */
export type Places = Readonly<Record<string, unknown>>;

const REFERENCE = /\{\{\s*([\w.-]+)\s*\}\}/g;
const ONLY_REFERENCE = /^\{\{\s*([\w.-]+)\s*\}\}$/;

/** The value at `inputs.ticket.ref`. Throws if there is none, or more than one. */
const lookUp = (path: string, places: Places): string | number | boolean => {
  const value = path
    .split('.')
    .reduce<unknown>(
      (place, name) =>
        typeof place === 'object' && place !== null ? (place as Places)[name] : undefined,
      places,
    );
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  throw new Error(`There is no value for {{ ${path} }}`);
};

/**
 * Puts values in the place of references like `{{ inputs.ticket.ref }}`, however deep they are. Text
 * that is one reference becomes its value as it is. A reference in a value stays as it is.
 */
export const fillIn = (given: unknown, places: Places): unknown => {
  if (typeof given === 'string') {
    const [, only] = ONLY_REFERENCE.exec(given) ?? [];
    if (only !== undefined) return lookUp(only, places);
    return given.replaceAll(REFERENCE, (_, path: string) => String(lookUp(path, places)));
  }
  if (Array.isArray(given)) return given.map((each) => fillIn(each, places));
  if (typeof given !== 'object' || given === null) return given;
  return Object.fromEntries(
    Object.entries(given).map(([name, value]) => [name, fillIn(value, places)]),
  );
};
