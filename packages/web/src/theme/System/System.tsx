import { TOKENS } from '@/theme/tokens';

import * as css from './System.css';

const SCALE = [
  [css.ask, 'Should the export include archived rows?', 'Hedvig Letters Serif 22 / 30'],
  [css.title, 'Dashboard', 'Hedvig Letters Serif 19 / 26'],
  [css.heading, 'Implement a feature', 'Hedvig Letters Serif 17 / 24'],
  [css.body, 'Login rate limit', 'Geist 14 / 20'],
  [css.meta, 'LIN-482', 'Geist 13'],
  [css.label, 'Max rounds', 'Geist 500 12 / 16'],
  [css.mono, 'npm test -- limiter', 'Geist Mono 13'],
] as const;

/** The theme on one page. Only Storybook shows it. */
export const System = () => (
  <>
    <section className={css.section}>
      <h2 className={css.label}>Colour</h2>
      <ul className={css.swatches}>
        {Object.entries(TOKENS.colour).map(([name, value]) => (
          <li key={name} className={css.swatch}>
            <span className={css.sample} style={{ background: value }} />
            {name}
            <code className={css.hex}>{value}</code>
          </li>
        ))}
      </ul>
    </section>
    <section className={css.section}>
      <h2 className={css.label}>Type</h2>
      <ul className={css.rows}>
        {SCALE.map(([className, example, spec]) => (
          <li key={spec} className={css.row}>
            <span className={className}>{example}</span>
            <span className={css.end}>{spec}</span>
          </li>
        ))}
      </ul>
    </section>
    <section className={css.section}>
      <h2 className={css.label}>Motion</h2>
      <ul className={css.rows}>
        {Object.entries(TOKENS.duration).map(([name, value]) => (
          <li key={name} className={css.row}>
            <span className={css.name}>{name}</span>
            <span className={css.bar} style={{ width: parseInt(value) }} />
            <span className={css.end}>{value}</span>
          </li>
        ))}
      </ul>
    </section>
  </>
);
