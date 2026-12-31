import { style } from '@vanilla-extract/css';

import { input } from '@/ui/Field/Field.css';

export const area = style([input, { padding: '7px 10px', resize: 'vertical' }]);
