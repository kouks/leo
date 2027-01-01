import { Button, Disclosure, DisclosurePanel } from 'react-aria-components';

import type { CheckResult } from '@leo/core/executor';

import { Chip } from '@/ui/Chip/Chip';
import { Icon } from '@/ui/Icon/Icon';

import { resultOf } from '../checkResult';
import * as css from './CheckList.css';

export type CheckListProps = { readonly checks: readonly CheckResult[] };

const row = (check: CheckResult) => {
  const { name, exitCode, output } = check;
  const isFailed = exitCode !== 0;
  const chip = <Chip tone={isFailed ? 'bad' : 'plain'}>{resultOf(check)}</Chip>;
  if (!isFailed || output === '')
    return (
      <div className={css.row}>
        {name} {chip}
      </div>
    );
  return (
    <Disclosure defaultExpanded>
      <Button slot="trigger" className={css.trigger}>
        <span className={css.name}>
          {name}
          <Icon name="chevron" />
        </span>{' '}
        {chip}
      </Button>
      <DisclosurePanel>
        <pre className={css.output}>{output}</pre>
      </DisclosurePanel>
    </Disclosure>
  );
};

/** How checks went. One that failed has the end of what it printed, which can be shut. */
export const CheckList = ({ checks }: CheckListProps) => (
  <ul>
    {checks.map((check, index) => (
      <li key={index}>{row(check)}</li>
    ))}
  </ul>
);
