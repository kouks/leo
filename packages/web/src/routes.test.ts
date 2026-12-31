import { describe, expect, it } from 'vitest';

import { href, routeAt } from './routes';

describe('href', () => {
  it('writes the address of a page', () => {
    expect(href('dashboard')).toBe('/');
    expect(href('job', 'a1')).toBe('/jobs/a1');
  });
});

describe('routeAt', () => {
  it('finds the page at a path', () => {
    expect(routeAt('/')).toEqual({ name: 'dashboard', id: null });
    expect(routeAt('/jobs/a1')).toEqual({ name: 'job', id: 'a1' });
  });

  it.each(['a/b', 'a b', '$&', 'ž'])('reads back the id "%s"', (id) => {
    expect(routeAt(href('job', id))).toEqual({ name: 'job', id });
  });

  it.each(['/nope', '/jobs', '/jobs/a/b', '/jobs/%', ''])('finds nothing at "%s"', (path) => {
    expect(routeAt(path)).toBeNull();
  });
});
