import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';

import { GITHUB, LINEAR, NOTION } from '@/data/integrationsFixture';

import { ConfigForm, type ConfigFormProps } from './ConfigForm';

const ACCEPT: ConfigFormProps['onSave'] = () => Promise.resolve(null);

const meta = {
  title: 'Integrations/ConfigForm',
  component: ConfigForm,
  args: { name: 'Linear', fields: LINEAR.fields, onSave: ACCEPT },
} satisfies Meta<typeof ConfigForm>;

export default meta;

type Story = StoryObj<typeof meta>;

/** Of a secret it only shows that Leo has one. */
export const Stored: Story = {};

/** A secret that the integration can do without can be taken back. */
export const Removable: Story = { args: { name: 'GitHub', fields: GITHUB.fields } };

export const Choice: Story = {
  args: {
    fields: [
      ...LINEAR.fields.slice(0, 1),
      {
        ...{ name: 'team', label: 'Default team', kind: 'choice', choices: ['Web', 'Platform'] },
        ...{ isRequired: false, isStored: true, value: 'Web' },
      },
    ],
  },
};

export const Refused: Story = {
  args: {
    ...{ name: 'Notion', fields: NOTION.fields },
    onSave: () =>
      Promise.resolve({ error: 'Check the settings', fields: { token: 'Fill this in' } }),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Save' }));
  },
};
