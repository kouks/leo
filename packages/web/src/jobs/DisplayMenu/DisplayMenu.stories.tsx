import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn, userEvent } from 'storybook/test';

import { COLUMNS } from '../listedJob';
import { DisplayMenu, type DisplayMenuProps } from './DisplayMenu';

const option = (label: string) => ({ id: label, label });

const Editable = (props: DisplayMenuProps) => {
  const [settings, setSettings] = useState(props.settings);
  const [isWaitingOnTop, setIsWaitingOnTop] = useState(props.isWaitingOnTop);
  const [shownColumns, setShownColumns] = useState(props.shownColumns);
  return (
    <DisplayMenu
      {...props}
      {...{ settings, isWaitingOnTop, shownColumns }}
      onSetting={(id, value) => {
        setSettings(settings.map((each) => (each.id === id ? { ...each, value } : each)));
      }}
      onWaitingOnTop={setIsWaitingOnTop}
      onColumns={setShownColumns}
    />
  );
};

const meta = {
  title: 'Jobs/DisplayMenu',
  component: DisplayMenu,
  args: {
    settings: [
      {
        id: 'group',
        label: 'Group by',
        options: ['Template', 'Status', 'Step', 'Repository', 'Nothing'].map(option),
        value: 'Status',
      },
      {
        id: 'order',
        label: 'Order by',
        options: ['Last change', 'Started', 'Name'].map(option),
        value: 'Last change',
      },
      {
        id: 'finished',
        label: 'Finished jobs',
        options: ['Hide', 'Last 7 days', 'All'].map(option),
        value: 'Last 7 days',
      },
    ],
    onSetting: fn(),
    isWaitingOnTop: false,
    onWaitingOnTop: fn(),
    columns: Object.entries(COLUMNS).map(([id, label]) => ({ id, label })),
    shownColumns: ['source', 'template', 'step', 'rounds', 'changed'],
    onColumns: fn(),
  },
  render: (args) => <Editable {...args} />,
} satisfies Meta<typeof DisplayMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Shut: Story = {};

export const Open: Story = {
  play: async () => {
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
  },
};

export const OpenPhone: Story = { ...Open, globals: { viewport: { value: 'mobile1' } } };
