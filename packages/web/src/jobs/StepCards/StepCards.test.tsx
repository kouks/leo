import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import type { JobStatus } from '@leo/core/job';

import { TEMPLATE } from '@/data/leoFixture';

import { StepCards, type StepCardsProps } from './StepCards';

const show = (props: Partial<StepCardsProps> = {}) => {
  const job = { status: 'running', currentStep: 'checks' } as const;
  const steps = TEMPLATE.steps.slice(0, 4);
  const view = (more: Partial<StepCardsProps>) => (
    <StepCards {...{ steps, job, runs: {}, lit: null, onShow: vi.fn() }} {...props} {...more} />
  );
  const { rerender } = render(view({}));
  return (more: Partial<StepCardsProps>) => {
    rerender(view(more));
  };
};
const cards = () => screen.getAllByRole('listitem');
/** What a card says to a screen reader after its badge. */
const wordsOf = (card: HTMLElement) =>
  within(card)
    .getAllByText(/./, { ignore: '[aria-hidden], [aria-hidden] *' })
    .map(({ textContent }) => textContent);

it('says what each step is and how far the job has come', () => {
  show({ runs: { spec: 1, build: 2, checks: 2 } });
  expect(screen.getByRole('group', { name: 'Steps' })).toBeTruthy();
  expect(cards().map(wordsOf)).toEqual([
    ['Spec', 'Opus', 'Done'],
    ['Build', 'Sonnet', 'Done, ran 2 times'],
    ['Checks', 'Tests, Lint, Types', 'Working, ran 2 times'],
    ['Review', 'Opus'],
  ]);
  const kinds = screen.getAllByRole('img').map(({ ariaLabel }) => ariaLabel);
  expect(kinds).toEqual(['agent', 'agent', 'script', 'agent']);
  expect(cards().map(({ ariaCurrent }) => ariaCurrent)).toEqual([null, null, 'step', null]);
  expect(screen.getAllByText('2×')).toHaveLength(2);
});

it.each<[JobStatus, string, look: string]>([
  ['running', 'Working', 'now'],
  ['waiting', 'Waiting for you', 'wait'],
  ['paused', 'Paused', 'held'],
  ['stopped', 'Stopped', 'held'],
  ['failed', 'Failed', 'held'],
  ['done', 'Done', 'done'],
])('marks the step of a job that is %s', (status, words, look) => {
  show({ job: { status, currentStep: 'review' } });
  const card = cards().at(-1);
  expect(card && wordsOf(card).at(-1)).toBe(words);
  expect(card?.className).toContain(`cards_${look}`);
});

it('counts the runs of a step that the job has to come back to', () => {
  show({ job: { status: 'running', currentStep: 'build' }, runs: { checks: 2, review: 1 } });
  const [, , checks, review] = cards().map(wordsOf);
  expect(checks?.at(-1)).toBe('ran 2 times');
  expect(review).toEqual(['Review', 'Opus']);
});

it('has nothing under the name of a step that says no more', () => {
  show({ steps: [{ key: 'spec', name: 'Spec', type: 'agent' }] });
  expect(cards().map(wordsOf)).toEqual([['Spec']]);
});

it('has the integration of an action by its name', () => {
  show({ steps: TEMPLATE.steps.slice(-1) });
  expect(cards().map(wordsOf)).toEqual([['Watch CI', 'GitHub']]);
});

it('points out one card', () => {
  const change = show();
  const lit = () => cards().map(({ className }) => className.includes('lit'));
  expect(lit()).toEqual([false, false, false, false]);
  change({ lit: 'build' });
  expect(lit()).toEqual([false, true, false, false]);
});

it('can be pressed where the step has run, and says which one the pointer is on', () => {
  const [onShow, onLight] = [vi.fn(), vi.fn()];
  show({ runs: { spec: 1, build: 2 }, onShow, onLight });
  const buttons = screen.getAllByRole('button');
  expect(buttons).toEqual([
    screen.getByRole('button', { name: 'agent Spec Opus Done' }),
    screen.getByRole('button', { name: 'agent Build Sonnet Done, ran 2 times' }),
  ]);
  const [, build] = buttons as [HTMLElement, HTMLElement];
  fireEvent.pointerEnter(build);
  fireEvent.click(build);
  fireEvent.pointerLeave(build);
  expect(onLight.mock.calls).toEqual([
    ['build', true],
    ['build', false],
  ]);
  expect(onShow.mock.calls).toEqual([['build']]);
});

it('brings the step that the job is in to the middle, and leaves it to the owner then', () => {
  const sizes = { offsetWidth: 100, clientWidth: 300 } as const;
  for (const [size, value] of Object.entries(sizes))
    vi.spyOn(HTMLElement.prototype, size as keyof typeof sizes, 'get').mockReturnValue(value);
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function at(
    this: HTMLElement,
  ) {
    return [...(this.parentElement?.children ?? [])].indexOf(this) * 120;
  });
  const change = show();
  const row = screen.getByRole('group', { name: 'Steps' });
  expect(row.scrollLeft).toBe(140);
  row.scrollLeft = 20;
  change({ lit: 'spec' });
  expect(row.scrollLeft).toBe(20);
  change({ job: { status: 'running', currentStep: 'review' } });
  expect(row.scrollLeft).toBe(260);
  vi.restoreAllMocks();
});
