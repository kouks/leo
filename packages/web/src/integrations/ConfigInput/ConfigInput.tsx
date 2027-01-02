import type { ConfigField } from '@leo/core/integrationApi';

import { Button } from '@/ui/Button/Button';
import { Select } from '@/ui/Select/Select';
import { TextField } from '@/ui/TextField/TextField';

import * as css from './ConfigInput.css';

export type ConfigInputProps = {
  readonly field: ConfigField;
  readonly value: string;
  /** What is wrong with it. */
  readonly problem: string | null;
  readonly onChange: (value: string) => void;
  /** Makes Leo forget a secret that the integration can do without. */
  readonly onRemove: () => void;
};

type ControlProps = Omit<ConfigInputProps, 'onRemove'>;

const control = ({ field, value, problem, onChange }: ControlProps) => {
  const { label, kind, choices } = field;
  const shared = { label, onChange, ...(problem !== null && { errorMessage: problem }) };
  if (kind === 'choice') {
    const options = choices.map((choice) => ({ id: choice, label: choice }));
    return <Select {...shared} value={value === '' ? null : value} options={options} />;
  }
  if (kind === 'text') return <TextField {...shared} value={value} />;
  const placeholder = field.isStored ? 'Stored' : '';
  return <TextField {...shared} {...{ value, placeholder }} type="password" />;
};

/** One token or setting of an integration. */
export const ConfigInput = ({ onRemove, ...props }: ConfigInputProps) => {
  const { label, kind, isStored, isRequired } = props.field;
  return (
    <div className={css.root}>
      {control(props)}
      {kind === 'secret' && isStored && !isRequired && (
        <div className={css.remove}>
          <Button icon="close" label={`Remove ${label}`} variant="quiet" onPress={onRemove} />
        </div>
      )}
    </div>
  );
};
