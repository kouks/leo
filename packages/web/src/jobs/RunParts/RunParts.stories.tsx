import type { Meta, StoryObj } from '@storybook/react-vite';

import type { RunEnd } from '@leo/core/activity';

import { FAILED } from '@/data/changesFixture';
import { fixtureStore, SPEC } from '@/data/leoFixture';
import { THEME_DIFF } from '@/data/themeFixture';
import { LeoContext } from '@/data/useLeo';

import { RunParts } from './RunParts';

const endingWith = (made: Partial<RunEnd>) => ({
  ...{ seq: 7, at: '2026-01-05T12:38:00.000Z', text: 'Done' },
  end: { outcome: 'ok', to: null, isBack: false, note: null, ...made },
});

const meta = {
  title: 'Jobs/RunParts',
  component: RunParts,
  args: { jobId: '14', ending: endingWith({ spec: SPEC }) },
  decorators: [
    (StoryView) => (
      <LeoContext value={fixtureStore({ runDiffs: { 7: THEME_DIFF } })}>
        <StoryView />
      </LeoContext>
    ),
  ],
} satisfies Meta<typeof RunParts>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Spec: Story = {};

export const Changes: Story = {
  args: { ending: endingWith({ changes: { files: 3, added: 6, removed: 1 } }) },
};

export const Checks: Story = { args: { ending: endingWith({ checks: FAILED }) } };
