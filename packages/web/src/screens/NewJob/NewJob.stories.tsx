import type { Meta, StoryObj } from '@storybook/react-vite';
import { screen, userEvent } from 'storybook/test';

import { GITHUB, INTEGRATIONS, LINEAR, NOTION } from '@/data/integrationsFixture';
import { fixtureStore, TEMPLATE } from '@/data/leoFixture';
import { NEW_JOB, PLANNING } from '@/data/newJobFixture';
import { type NewJobActions } from '@/data/newJobActions';
import { LeoContext } from '@/data/useLeo';

import { NewJob } from './NewJob';

const ON = {
  templates: [TEMPLATE],
  integrations: [GITHUB, LINEAR, { ...NOTION, isEnabled: true }],
};

const around = (
  state: Parameters<typeof fixtureStore>[0],
  actions: Partial<NewJobActions> = {},
) => {
  const store = { ...fixtureStore(state), newJob: { ...NEW_JOB, ...actions } };
  return [
    (StoryView: () => React.JSX.Element) => <LeoContext value={store}>{StoryView()}</LeoContext>,
  ];
};

const meta = {
  title: 'Screens/NewJob',
  component: NewJob,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof NewJob>;

export default meta;

type Story = StoryObj<typeof meta>;

const fill: NonNullable<Story['play']> = async ({ canvas }) => {
  await userEvent.type(canvas.getByRole('textbox', { name: 'Linear ticket' }), 'LIN-482');
  await canvas.findAllByText('CSV export');
  await userEvent.click(canvas.getByRole('button', { name: /GitHub repository/ }));
  await userEvent.click(await screen.findByRole('option', { name: 'acme/web' }));
};

export const Empty: Story = { decorators: around(ON) };
export const Filled: Story = { decorators: around(ON), play: fill };
export const FilledPhone: Story = {
  ...Filled,
  globals: { viewport: { value: 'mobile1' } },
};

/** All of Leo's agents are busy, and nobody has set Notion up. */
export const Queued: Story = {
  decorators: around(
    { templates: [TEMPLATE], integrations: INTEGRATIONS },
    { ahead: () => Promise.resolve(3) },
  ),
};

export const Refused: Story = {
  decorators: around(ON, {
    start: () =>
      Promise.resolve({
        value: null,
        problem: {
          error: 'Check what the job is given',
          fields: { baseBranch: 'acme/web has no branch "next"' },
        },
      }),
  }),
  play: async (context) => {
    await fill(context);
    const { canvas } = context;
    await userEvent.type(canvas.getByRole('textbox', { name: 'Base branch' }), 'next');
    await userEvent.click(canvas.getByRole('button', { name: 'Start job' }));
    await canvas.findByText('acme/web has no branch "next"');
  },
};

export const TwoTemplates: Story = {
  decorators: around({ ...ON, templates: [TEMPLATE, PLANNING] }),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('radio', { name: 'Plan a project' }));
  },
};
