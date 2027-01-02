import { IntegrationRow } from '@/integrations/IntegrationRow/IntegrationRow';
import { PROVIDED } from '@/integrations/provided';
import { Bar } from '@/layout/Bar/Bar';

import * as css from './Integrations.css';
import { useIntegrations } from './Integrations.hooks';

/** What Leo can connect to. */
export const Integrations = () => {
  const { rows } = useIntegrations();
  return (
    <>
      <Bar title="Integrations" />
      <div className={css.root}>
        <div className={css.head} aria-hidden="true">
          <span />
          {PROVIDED.map(({ key, label }) => (
            <span key={key}>{label}</span>
          ))}
        </div>
        {rows.map((row) => (
          <IntegrationRow key={row.integration.id} {...row} />
        ))}
      </div>
    </>
  );
};
