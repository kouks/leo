import type { ConfigField } from '@leo/core/integrationApi';
import type { Problem } from '@leo/core/problem';

import { Button } from '@/ui/Button/Button';

import { ConfigInput } from '../ConfigInput/ConfigInput';
import * as css from './ConfigForm.css';
import { useConfigForm } from './ConfigForm.hooks';

export type ConfigFormProps = {
  /** The integration's name. */
  readonly name: string;
  readonly fields: readonly ConfigField[];
  /** Gets the values by the names of their fields. Returns what is wrong with them, or null. */
  readonly onSave: (config: Readonly<Record<string, string>>) => Promise<Problem | null>;
};

/** The tokens and settings of an integration, by what it asks for. */
export const ConfigForm = (props: ConfigFormProps) => {
  const { form, inputs, problem, isSaving, handleSubmit } = useConfigForm(props);
  return (
    <form
      ref={form}
      className={css.root}
      aria-label={`${props.name} settings`}
      onSubmit={handleSubmit}
    >
      <div className={css.fields}>
        {inputs.map((input) => (
          <ConfigInput key={input.field.name} {...input} />
        ))}
        <div className={css.save}>
          <Button type="submit" variant="primary">
            {isSaving ? 'Saving' : 'Save'}
          </Button>
        </div>
      </div>
      <p className={css.problem} role="alert">
        {problem}
      </p>
    </form>
  );
};
