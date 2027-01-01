import { expect, it } from 'vitest';

import { specOf } from './spec';

const read = (spec: string) =>
  specOf({ seq: 1, at: '', jobId: '1', type: 'step_ended', step: 'spec', outcome: 'ok', spec });

it('reads the Markdown that specs are made of', () => {
  const markdown = `# Spec: CSV export

Jot can only make **text tables**,
which spreadsheets do not open.

## Done when
- \`src/csv.js\` exports \`toCsv\`.
  It adds no dependencies.
* Nothing else changes.

1. First
2. Second

\`\`\`js
# not a heading
- not a point
\`\`\`
After it.
`;
  expect(read(markdown)).toEqual([
    { kind: 'text', text: 'Jot can only make text tables, which spreadsheets do not open.' },
    { kind: 'heading', text: 'Done when' },
    {
      kind: 'points',
      points: [
        '`src/csv.js` exports `toCsv`. It adds no dependencies.',
        'Nothing else changes.',
        'First',
        'Second',
      ],
    },
    { kind: 'code', text: '# not a heading\n- not a point' },
    { kind: 'text', text: 'After it.' },
  ]);
});

it('takes anything else as text', () => {
  expect(read('Just do it')).toEqual([{ kind: 'text', text: 'Just do it' }]);
  expect(read(' \n\n')).toEqual([]);
  expect(read('<b>#1</b> -1')).toEqual([{ kind: 'text', text: '<b>#1</b> -1' }]);
});
