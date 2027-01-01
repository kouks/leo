import type { JobDetail } from '@leo/core/api';

import { Pill } from '@/ui/Pill/Pill';

import * as css from './JobFacts.css';

export type JobFactsProps = {
  readonly template: { readonly title: string; readonly href: string };
  readonly started: string;
  readonly inputs: JobDetail['inputs'];
};

/** What a job was given, beside what it does. */
export const JobFacts = ({ template, started, inputs }: JobFactsProps) => (
  <aside className={css.root} aria-label="About the job">
    <dl className={css.facts}>
      <div className={css.fact}>
        <dt className={css.name}>Template</dt>
        <dd className={css.value}>
          <Pill label={template.title} icon="templates" href={template.href} />
        </dd>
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
        <ul className={css.list}>
          {inputs.map(({ type, ref, title, url }) => (
            <li key={`${type} ${ref}`} className={css.input}>
              <Pill
                label={title}
                reference={ref === title ? undefined : ref}
                // Without a page it is only on this computer, and in no integration.
                integration={url === undefined ? undefined : type.split('.')[0]}
                href={url}
              />
            </li>
          ))}
        </ul>
      </section>
    )}
  </aside>
);
