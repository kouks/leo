import { NumberField } from '@/ui/NumberField/NumberField';
import { Switch } from '@/ui/Switch/Switch';
import { TextArea } from '@/ui/TextArea/TextArea';
import { TextField } from '@/ui/TextField/TextField';

import type { Choices } from '../choices';
import { pair } from '../Form.css';
import * as css from './ChoiceFields.css';

export type ChoiceFieldsProps = {
  readonly choices: Choices;
  readonly onChange: (change: Partial<Choices>) => void;
  /** The template's own, for as long as the owner has not changed it. */
  readonly maxRounds: number;
  /** Why Leo did not take one, by its name. */
  readonly problemOf: (name: keyof Choices) => string | undefined;
};

type SetChoice = <K extends keyof Choices>(name: K) => (value: Choices[K]) => void;

const switches = ({ approveSpec, draftPr }: Choices, set: SetChoice) => (
  <div className={css.switches}>
    <Switch label="Approve spec first" isSelected={approveSpec} onChange={set('approveSpec')} />
    <Switch label="Draft PR" isSelected={draftPr} onChange={set('draftPr')} />
  </div>
);

/** What the owner can choose for any job. */
export const ChoiceFields = (props: ChoiceFieldsProps) => {
  const { choices, onChange, maxRounds, problemOf } = props;
  const set: SetChoice = (name) => (value) => {
    onChange({ [name]: value });
  };
  const wrong = (name: keyof Choices) => {
    const errorMessage = problemOf(name);
    return errorMessage === undefined ? {} : { errorMessage };
  };
  return (
    <>
      <div className={pair}>
        <TextField
          label="Base branch"
          placeholder="Default"
          value={choices.baseBranch}
          onChange={set('baseBranch')}
          {...wrong('baseBranch')}
        />
        <NumberField
          label="Max rounds"
          minValue={1}
          maxValue={10}
          value={choices.maxRounds ?? maxRounds}
          onChange={set('maxRounds')}
          {...wrong('maxRounds')}
        />
      </div>
      <TextArea label="Notes" value={choices.notes} onChange={set('notes')} {...wrong('notes')} />
      {switches(choices, set)}
    </>
  );
};
