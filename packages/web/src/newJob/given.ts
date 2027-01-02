import type { TemplateInputSummary } from '@leo/core/api';
import type { FoundInput } from '@leo/core/integration';

/** What the owner has put in one of the inputs. */
export type Given = {
  /** What they typed, for an input whose ID is typed. */
  readonly text: string;
  readonly found: readonly FoundInput[];
};

export const NOTHING: Given = { text: '', found: [] };

/** An input of the template, with what is in it. */
export type InputFieldProps = {
  readonly input: TemplateInputSummary;
  readonly given: Given;
  readonly onChange: (given: Given) => void;
  /** Why Leo did not take it. */
  readonly problem?: string | undefined;
  /** Why it is of no use now: its integration is off. */
  readonly offReason?: string | undefined;
};

/** What goes around the control. */
export const aboutOf = ({ input, problem, offReason }: InputFieldProps) => ({
  label: input.label,
  ...(problem !== undefined && { errorMessage: problem }),
  ...(offReason !== undefined && { disabledReason: offReason }),
});

type Filled = Pick<InputFieldProps, 'input' | 'given' | 'offReason'>;

const gapIn = ({ input, given, offReason }: Filled): string | null => {
  if (offReason !== undefined) return input.isRequired ? offReason : null;
  if (given.found.length > 0) return null;
  // Nobody knows yet what it stands for, or it stands for nothing.
  if (given.text.trim() !== '') return `Unknown ${input.label}`;
  return input.isRequired ? `Missing ${input.label}` : null;
};

/** Why a job can't start with these inputs. Null when it can. */
export const firstGap = (fields: readonly Filled[]): string | null =>
  fields.reduce<string | null>((gap, field) => gap ?? gapIn(field), null);

/** What Leo takes: the references, by the names of the inputs. */
export const refsOf = (fields: readonly Filled[]): Readonly<Record<string, readonly string[]>> =>
  Object.fromEntries(
    fields
      .filter(({ given, offReason }) => offReason === undefined && given.found.length > 0)
      .map(({ input, given }) => [input.name, given.found.map(({ ref }) => ref)]),
  );
