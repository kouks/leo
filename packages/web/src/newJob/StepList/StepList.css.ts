import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';

export const root = style({ padding: '20px 24px' });
export const heading = style({ ...text.label, marginBottom: 6 });
export const step = style({ display: 'flex', alignItems: 'center', gap: 10, minHeight: 36 });
