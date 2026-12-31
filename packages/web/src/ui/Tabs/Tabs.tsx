import type { ReactNode } from 'react';
import {
  SelectionIndicator,
  Tab,
  TabList,
  TabPanel,
  TabPanels,
  Tabs as AriaTabs,
} from 'react-aria-components';

import * as css from './Tabs.css';

export type TabsProps = {
  /** What the tabs are about, for screen readers. */
  readonly label: string;
  /** The first one is open to begin with. */
  readonly tabs: readonly {
    readonly id: string;
    readonly label: string;
    readonly content: ReactNode;
  }[];
};

/** Views of one thing that take turns. A line slides to the open one. */
export const Tabs = ({ label, tabs }: TabsProps) => (
  <AriaTabs>
    <TabList className={css.list} aria-label={label}>
      {tabs.map((tab) => (
        <Tab key={tab.id} id={tab.id} className={css.tab}>
          {tab.label}
          <SelectionIndicator className={css.line} />
        </Tab>
      ))}
    </TabList>
    <TabPanels>
      {tabs.map(({ id, content }) => (
        <TabPanel key={id} id={id} className={css.panel}>
          {content}
        </TabPanel>
      ))}
    </TabPanels>
  </AriaTabs>
);
