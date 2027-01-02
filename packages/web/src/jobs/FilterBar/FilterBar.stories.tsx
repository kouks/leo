import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn, screen, userEvent } from 'storybook/test';

import { filteredBy, QUICK } from '../choicesFixture';
import displayMenu from '../DisplayMenu/DisplayMenu.stories';
import { FilterBar, type FilterBarProps } from './FilterBar';

const Editable = (props: FilterBarProps) => {
  const [properties, setProperties] = useState(props.properties);
  return (
    <FilterBar
      {...props}
      properties={properties}
      onChoose={(id, chosen) => {
        setProperties(properties.map((each) => (each.id === id ? { ...each, chosen } : each)));
      }}
    />
  );
};

const meta = {
  title: 'Jobs/FilterBar',
  component: FilterBar,
  args: {
    quick: QUICK,
    properties: filteredBy({}),
    onQuick: fn(),
    onChoose: fn(),
    display: displayMenu.args,
    isChanged: false,
    isBuiltIn: true,
    onReset: fn(),
    onSave: fn(),
    onCreate: fn(),
  },
  render: (args) => <Editable {...args} />,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof FilterBar>;

export default meta;

type Story = StoryObj<typeof meta>;

const PHONE = { globals: { viewport: { value: 'mobile1' } } };
const ONE = filteredBy({ Status: ['Waiting for you', 'Working', 'Paused'] });
const SEVERAL = filteredBy({
  'Needs you': ['Yes'],
  Status: ['Waiting for you', 'Working', 'Paused', 'Failed', 'Stopped'],
  Template: ['Implement a feature'],
  Repository: ['acme/a-repository-with-quite-a-long-name'],
});

export const NoFilter: Story = {};
export const OneFilter: Story = { args: { properties: ONE } };
export const OneFilterPhone: Story = { ...OneFilter, ...PHONE };
export const Several: Story = { args: { properties: SEVERAL, isChanged: true } };
export const SeveralPhone: Story = { ...Several, ...PHONE };

/** A view of the owner's is saved as it is, without a word. */
export const OwnViewChanged: Story = {
  args: { properties: ONE, isChanged: true, isBuiltIn: false },
};

export const ChipOpen: Story = {
  args: { properties: ONE },
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: /^Waiting for you, Working/ }));
  },
};

export const Naming: Story = {
  args: { properties: ONE, isChanged: true },
  play: async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Save view' }));
  },
};
export const NamingPhone: Story = { ...Naming, ...PHONE };
