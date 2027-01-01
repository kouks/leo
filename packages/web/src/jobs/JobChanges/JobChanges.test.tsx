import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { JobDiff } from '@leo/core/api';

import { LIMITER, WITHOUT_LINES } from '@/data/changesFixture';
import { fixtureStore } from '@/data/leoFixture';
import type { LeoState } from '@/data/leoState';
import { LeoContext } from '@/data/useLeo';

import { JobChanges } from './JobChanges';

const { binary, long, renamed } = WITHOUT_LINES;

const inLeo = (diff: LeoState['diff'], commit: string | null = 'f00d') => (
  <LeoContext value={fixtureStore({ diff })}>
    <JobChanges job={{ id: '14', commit }} />
  </LeoContext>
);
const changesOf = (files: JobDiff['files'], isCut = false): LeoState['diff'] => ({
  jobId: '14',
  changes: { files, isCut },
});

const picked = () =>
  within(screen.getByRole('list', { name: 'Changed files' }))
    .getAllByRole('button')
    .filter((row) => row.getAttribute('aria-pressed') === 'true')
    .map(({ textContent }) => textContent);

describe('the files', () => {
  it('are listed with how much changed, the first one picked', () => {
    render(inLeo(changesOf([LIMITER, binary, renamed])));
    const rows = screen.getAllByRole('button').map(({ textContent }) => textContent);
    expect(rows).toEqual([
      'src/auth/limiter.ts+3 −1',
      'logo.pngBinary',
      'src/session.ts → src/auth/session.ts+0 −0',
    ]);
    expect(picked()).toEqual(['src/auth/limiter.ts+3 −1']);
  });

  it('show their own lines once they are picked', () => {
    const other = { ...LIMITER, path: 'src/other.ts', hunks: [LIMITER.hunks?.[0] ?? []] };
    render(inLeo(changesOf([LIMITER, other])));
    expect(screen.getByRole('region', { name: 'src/auth/limiter.ts' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /other/ }));
    expect(picked()).toEqual(['src/other.ts+3 −1']);
    expect(screen.getAllByRole('region').map(({ ariaLabel }) => ariaLabel)).toEqual([
      'src/other.ts',
    ]);
    // A second press leaves it picked.
    fireEvent.click(screen.getByRole('button', { name: /other/ }));
    expect(picked()).toEqual(['src/other.ts+3 −1']);
  });

  it('keep the one that is picked when the diff changes, as long as it is there', () => {
    const { rerender } = render(inLeo(changesOf([LIMITER, binary])));
    fireEvent.click(screen.getByRole('button', { name: /logo/ }));
    rerender(inLeo(changesOf([long, LIMITER, { ...binary }])));
    expect(picked()).toEqual(['logo.pngBinary']);
    rerender(inLeo(changesOf([long, LIMITER])));
    expect(picked()).toEqual(['pnpm-lock.yaml+9120 −840']);
  });
});

describe('the lines', () => {
  it('have a sign and a number, not only a colour', () => {
    render(inLeo(changesOf([LIMITER])));
    const rows = screen.getAllByRole('row').map(({ children }) => [...children]);
    const numbers = rows.map(([number]) => number?.textContent.replace('\u00a0', ' '));
    expect(numbers).toEqual(['  12', '- 13', '+ 13', '+ 14', '  15', '+ 41']);
    expect(rows[1]?.[1]?.textContent).toBe('  return true;');
  });

  it('are text, whatever they look like', () => {
    const text = '<img src="x" onerror="alert(1)">';
    const hunks = [[{ kind: 'add', old: null, new: 1, text }]] as const;
    render(inLeo(changesOf([{ ...LIMITER, path: '<b>bold</b>.ts', hunks }])));
    expect(screen.getByRole('row').lastElementChild?.textContent).toBe(text);
    expect(document.querySelector('img, b')).toBeNull();
  });

  it.each([
    [binary, 'Binary file'],
    [long, 'Too long to show'],
    [renamed, 'No lines changed'],
  ])('say why there are none: %#', (file, words) => {
    render(inLeo(changesOf([file])));
    screen.getByText(words);
    expect(screen.queryByRole('region')).toBeNull();
  });
});

describe('without a file', () => {
  it.each<[string, LeoState['diff'], string | null]>([
    ['No changes yet', null, null],
    ['No changes yet', changesOf([]), 'f00d'],
    ['Could not load the changes', { jobId: '14', changes: 'failed' }, 'f00d'],
    // It is on its way, or it is another job's.
    ['', null, 'f00d'],
    ['', { jobId: '12', changes: { files: [LIMITER], isCut: false } }, 'f00d'],
  ])('says "%s": %#', (words, diff, commit) => {
    const { container } = render(inLeo(diff, commit));
    expect(container.textContent).toBe(words);
  });
});

it('says when there is more than it shows', () => {
  const { rerender } = render(inLeo(changesOf([LIMITER], true)));
  screen.getByText('Too big to show in full');
  rerender(inLeo(changesOf([LIMITER])));
  expect(screen.queryByText('Too big to show in full')).toBeNull();
});
