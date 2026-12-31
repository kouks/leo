import type { JobDetail } from '@leo/core/api';

import * as css from './JobFacts.css';

export type JobFactsProps = {
  /** The template's title. */
  readonly template: string;
  readonly started: string;
  readonly inputs: JobDetail['inputs'];
};

/** What a job was given, beside what it does. */
export const JobFacts = ({ template, started, inputs }: JobFactsProps) => (
  <aside className={css.root} aria-label="About the job">
    <dl className={css.facts}>
      <div className={css.fact}>
        <dt className={css.name}>Template</dt>
        <dd className={css.value}>{template}</dd>
      </div>
      <div className={css.fact}>
        <dt className={css.name}>Started</dt>
        <dd className={css.value}>{started}</dd>
      </div>
    </dl>
    {inputs.length > 0 && (
      <section className={css.inputs} aria-labelledby="inputs">
        <h2 className={css.heading} id="inputs">
          Inputs
        </h2>
        <ul>
          {inputs.map(({ type, ref, title }) => (
            <li key={`${type} ${ref}`}>{ref === title ? ref : `${ref} ${title}`}</li>
          ))}
        </ul>
      </section>
    )}
  </aside>
);
