import { Button, Disclosure, DisclosurePanel } from 'react-aria-components';

import type { CheckResult } from '@leo/core/executor';

import { Chip } from '@/ui/Chip/Chip';
import { Icon } from '@/ui/Icon/Icon';

import { resultOf } from '../checkResult';
import * as css from './CheckList.css';

export type CheckListProps = { readonly checks: readonly CheckResult[] };

const row = (check: CheckResult, index: number) => {
  const { name, exitCode, output } = check;
  const isFailed = exitCode !== 0;
  const chip = <Chip tone={isFailed ? 'bad' : 'plain'}>{resultOf(check)}</Chip>;
  if (!isFailed || output === '')
    return (
      <li key={index} className={css.item}>
        <div className={css.row}>
          {name} {chip}
        </div>
      </li>
    );
  return (
    <li key={index} className={css.item}>
      <Disclosure>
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
    </li>
  );
};

/** How a job's last checks went. One that failed opens to the end of what it printed. */
export const CheckList = ({ checks }: CheckListProps) => (
  <ul className={css.root}>{checks.map(row)}</ul>
);
