import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { LinkButton } from './LinkButton';

it('is a link, named by its label when it is only an icon', () => {
  render(<LinkButton href="/new" icon="plus" label="New job" />);
  expect(screen.getByRole('link', { name: 'New job' }).getAttribute('href')).toBe('/new');
});
