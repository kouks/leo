import { describe, expect, it } from 'vitest';

import { issueIn, repositoryIn } from './reference';

describe('the name of a repository', () => {
  it.each([
    'acme/web.app',
    ' acme/web.app ',
    'https://github.com/acme/web.app',
    'http://www.github.com/acme/web.app/',
    'github.com/acme/web.app.git',
    'git@github.com:acme/web.app.git',
  ])('is in "%s"', (text) => {
    expect(repositoryIn(text)).toBe('acme/web.app');
  });

  it('needs no organization when there is a default one', () => {
    expect(repositoryIn('web', 'acme')).toBe('acme/web');
    expect(repositoryIn('other/web', 'acme')).toBe('other/web');
    expect(repositoryIn('web')).toBeNull();
  });

  it.each([
    '',
    '--web/web',
    '-R/web',
    'acme/..',
    '..',
    'acme/web/tree/main',
    'acme/web?x',
    'acme web',
    'https://example.com/acme/web',
  ])('is not in "%s"', (text) => {
    expect(repositoryIn(text, 'acme')).toBeNull();
  });
});

describe('a pull request or an issue', () => {
  it.each([
    'acme/web#12',
    'https://github.com/acme/web/pull/12',
    'https://github.com/acme/web/pull/12/files?w=1#diff-1',
    'https://github.com/acme/web/issues/12#issuecomment-3',
  ])('is in "%s"', (text) => {
    expect(issueIn(text)).toEqual({ repository: 'acme/web', number: '12' });
  });

  it('needs no organization when there is a default one', () => {
    expect(issueIn('web#12', 'acme')).toEqual({ repository: 'acme/web', number: '12' });
  });

  it.each(['', '12', '#12', 'web#12', 'acme/web', 'acme/web#', '-R/web#1', 'acme/web#1x'])(
    'is not in "%s"',
    (text) => {
      expect(issueIn(text)).toBeNull();
    },
  );
});
