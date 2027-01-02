import type { ReactNode } from 'react';

import type { JobDetail } from '@leo/core/api';

import { Pill } from '@/ui/Pill/Pill';

import { referenceOf } from '../referenceOf';
import * as css from './JobFacts.css';

export type JobFactsProps = {
  readonly template: { readonly title: string; readonly href: string };
  readonly started: string;
  /** "184k tokens", or null before there is anything to tell. */
  readonly usage: string | null;
  readonly inputs: JobDetail['inputs'];
};

const fact = (name: string, value: ReactNode) => (
  <div className={css.fact}>
    <dt className={css.name}>{name}</dt>
    <dd className={css.value}>{value}</dd>
  </div>
);

/** What a job was given, beside what it does. */
export const JobFacts = ({ template, started, usage, inputs }: JobFactsProps) => (
  <aside className={css.root} aria-label="About the job">
    <dl className={css.facts}>
      {fact('Template', <Pill label={template.title} icon="templates" href={template.href} />)}
      {fact('Started', started)}
      {usage !== null && fact('Usage', usage)}
    </dl>
    {inputs.length > 0 && (
      <section className={css.inputs} aria-labelledby="inputs">
        <h2 className={css.heading} id="inputs">
          Inputs
        </h2>
        <ul className={css.list}>
          {inputs.map(({ type, url, ...input }) => (
            <li key={`${type} ${input.ref}`} className={css.input}>
              <Pill
                label={input.title}
                reference={referenceOf(input)}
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
