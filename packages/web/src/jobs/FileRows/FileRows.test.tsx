import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { LIMITER, WITHOUT_LINES } from '@/data/changesFixture';

import { FileRows } from './FileRows';

const files = [LIMITER, ...Object.values(WITHOUT_LINES)];
const opened = () =>
  screen
    .getAllByRole('button')
    .filter(({ ariaExpanded }) => ariaExpanded === 'true')
    .map(({ textContent }) => textContent);

it('says of each file how much changed', () => {
  render(<FileRows diff={{ files, isCut: false }} />);
  const rows = screen.getAllByRole('button').map(({ textContent }) => textContent);
  expect(rows).toEqual([
    'src/auth/limiter.ts +3 −1',
    'logo.png Binary',
    'pnpm-lock.yaml +9120 −840',
    'src/session.ts → src/auth/session.ts ',
  ]);
  expect(screen.getByText('+3').className).toContain('added');
  expect(screen.getByText('−1').className).toContain('removed');
  expect(opened()).toEqual([]);
});

it('opens a file to its lines, and leaves the others', () => {
  const { container } = render(<FileRows diff={{ files, isCut: false }} />);
  const row = screen.getByRole('button', { name: 'src/auth/limiter.ts +3 −1' });
  // Not even out of sight: a job can change thousands of lines.
  expect(container.querySelector('table')).toBeNull();
  fireEvent.click(row);
  fireEvent.click(screen.getByRole('button', { name: 'logo.png Binary' }));
  expect(screen.getByRole('region', { name: 'src/auth/limiter.ts' }).textContent).toContain(
    'redis.incr(key)',
  );
  screen.getByText('Binary file');
  expect(opened()).toHaveLength(2);
  fireEvent.click(row);
  expect(screen.queryByRole('region')).toBeNull();
});

it('can have the first file open from the start', () => {
  render(<FileRows diff={{ files, isCut: false }} isFirstOpen />);
  expect(opened()).toEqual(['src/auth/limiter.ts +3 −1']);
});

it('says when there is more, and when there is nothing to show', () => {
  const { rerender, container } = render(<FileRows diff={{ files, isCut: true }} />);
  screen.getByText('Too big to show in full');
  rerender(<FileRows diff="failed" />);
  expect(container.textContent).toBe('Could not load the changes');
  rerender(<FileRows diff={null} />);
  expect(container.textContent).toBe('');
});
