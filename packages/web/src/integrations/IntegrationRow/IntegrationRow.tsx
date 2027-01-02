import type { IntegrationSummary } from '@leo/core/integrationApi';

import { Button } from '@/ui/Button/Button';
import { Chip } from '@/ui/Chip/Chip';
import { Fold } from '@/ui/Fold/Fold';
import { IntegrationMark } from '@/ui/IntegrationMark/IntegrationMark';
import { Switch } from '@/ui/Switch/Switch';

import { ConfigForm } from '../ConfigForm/ConfigForm';
import { PROVIDED } from '../provided';
import * as css from './IntegrationRow.css';
import { useIntegrationRow } from './IntegrationRow.hooks';

export type IntegrationRowProps = {
  readonly integration: IntegrationSummary;
  /** Whether its settings are on screen. */
  readonly isOpen: boolean;
  readonly onOpenChange: (isOpen: boolean) => void;
};

const provided = (integration: IntegrationSummary, { key, label }: (typeof PROVIDED)[number]) =>
  integration[key].length > 0 && (
    <div key={key} className={css.groups[key]}>
      <span className={css.label} aria-hidden="true">
        {label}
      </span>
      <ul className={css.chips} aria-label={label}>
        {integration[key].map((each) => (
          <li key={each}>
            <Chip tone={integration.isEnabled ? 'outline' : 'faint'}>{each}</Chip>
          </li>
        ))}
      </ul>
    </div>
  );

/** What Leo can connect to: what that provides, its switch, and its settings. */
export const IntegrationRow = (props: IntegrationRowProps) => {
  const { integration, isOpen, onOpenChange } = props;
  const { id, name, fields } = integration;
  const { isOn, problem, button, handleSwitch, handleSave } = useIntegrationRow(props);
  return (
    <section className={css.root} aria-label={name}>
      <div className={css.row}>
        <h2 className={css.name}>
          <IntegrationMark id={id} size="large" />
          {name}
        </h2>
        {PROVIDED.map((group) => provided(integration, group))}
        <div className={css.end}>
          <Button
            ref={button}
            variant="quiet"
            isExpanded={isOpen}
            onPress={() => {
              onOpenChange(!isOpen);
            }}
          >
            Configure
          </Button>
          <Switch label={name} isLabelHidden isSelected={isOn} onChange={handleSwitch} />
        </div>
        <p className={css.problem} role="alert">
          {problem}
        </p>
      </div>
      <Fold isOpen={isOpen}>
        <ConfigForm name={name} fields={fields} onSave={handleSave} />
      </Fold>
    </section>
  );
};
