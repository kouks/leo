import type { TemplateSummary } from '@leo/core/api';
import type { IntegrationSummary } from '@leo/core/integrationApi';

import * as columns from '@/layout/Columns.css';
import { RadioCards } from '@/ui/RadioCards/RadioCards';

import { ChoiceFields } from '../ChoiceFields/ChoiceFields';
import { pair } from '../Form.css';
import { FormBar } from '../FormBar/FormBar';
import { InputField } from '../InputField/InputField';
import { StepList } from '../StepList/StepList';
import type { InputCell } from '../useInputFields';
import * as css from './JobForm.css';
import { useJobForm } from './JobForm.hooks';

export type JobFormProps = {
  /** At least one. */
  readonly templates: readonly TemplateSummary[];
  readonly integrations: readonly IntegrationSummary[];
  /** How many jobs this one would wait behind. */
  readonly ahead: number;
  /** Where the owner goes without starting a job. */
  readonly back: string;
};

const cell = ({ key, isNew, ...field }: InputCell) => (
  <div
    key={key}
    className={css.cells[field.input.isMany ? 'wide' : 'narrow'][isNew ? 'arriving' : 'here']}
  >
    <InputField {...field} />
  </div>
);

/** What a job is given, and what the owner chooses for it. */
export const JobForm = (props: JobFormProps) => {
  const { form, template, options, hasChanged, inputs, choices, ...handle } = useJobForm(props);
  const { gap, isStarting } = handle;
  return (
    <form ref={form} className={css.root} aria-label="New job" onSubmit={handle.handleSubmit}>
      <FormBar ahead={props.ahead} back={props.back} gap={gap} isStarting={isStarting} />
      <div className={columns.body}>
        <div className={columns.main}>
          <div className={css.part}>
            <RadioCards
              label="Template"
              options={options}
              value={template.name}
              onChange={handle.handleTemplate}
            />
          </div>
          <div className={css.part}>
            <div className={pair}>{inputs.map(cell)}</div>
          </div>
          <div className={css.part}>
            <ChoiceFields {...choices} />
          </div>
        </div>
        <div className={columns.side}>
          <StepList key={template.name} steps={template.steps} isNew={hasChanged} />
        </div>
      </div>
    </form>
  );
};
