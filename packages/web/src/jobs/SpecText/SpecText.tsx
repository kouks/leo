import { Fragment } from 'react';

import type { Spec, SpecBlock } from '@leo/core/api';

import * as css from './SpecText.css';

export type SpecTextProps = { readonly spec: Spec };

/** What is between two backticks is code. */
const inline = (text: string) =>
  text.split('`').map((part, index) => (index % 2 === 0 ? part : <code key={index}>{part}</code>));

const block = (content: SpecBlock) => {
  switch (content.kind) {
    case 'heading':
      return <h3 className={css.heading}>{inline(content.text)}</h3>;
    case 'text':
      return <p>{inline(content.text)}</p>;
    case 'code':
      return <pre className={css.code}>{content.text}</pre>;
    case 'points':
      return (
        <ul className={css.points}>
          {content.points.map((point, index) => (
            <li key={index} className={css.point}>
              {inline(point)}
            </li>
          ))}
        </ul>
      );
  }
};

/** What a job sets out to build. Its headings stand under that of the part of the page it is in. */
export const SpecText = ({ spec }: SpecTextProps) => (
  <div className={css.root}>
    {spec.map((content, index) => (
      <Fragment key={index}>{block(content)}</Fragment>
    ))}
  </div>
);
