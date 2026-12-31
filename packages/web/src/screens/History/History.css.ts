import { style } from '@vanilla-extract/css';

import { text } from '@/theme/text';

export const none = style({ ...text.meta, padding: '20px 24px' });
export const more = style({ padding: '12px 24px 24px' });
