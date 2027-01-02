import type { Meta, StoryObj } from '@storybook/react-vite';

import { INTEGRATIONS } from '@/data/integrationsFixture';
import { fixtureStore } from '@/data/leoFixture';
import { LeoContext } from '@/data/useLeo';

import { Integrations } from './Integrations';

const meta = {
  title: 'Screens/Integrations',
  component: Integrations,
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ integrations: INTEGRATIONS })}>
        <StoryView />
      </LeoContext>
    ),
  ],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Integrations>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Desktop: Story = {};

export const Phone: Story = { globals: { viewport: { value: 'mobile1' } } };
