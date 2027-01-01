import { Button, Disclosure, DisclosurePanel } from 'react-aria-components';

import type { ChangedFile, JobDiff } from '@leo/core/api';

import { Icon } from '@/ui/Icon/Icon';

import { DiffView } from '../DiffView/DiffView';
import { LineCounts } from '../LineCounts/LineCounts';
import * as css from './FileRows.css';

export type FileRowsProps = {
  /** Null while it is on its way. */
  readonly diff: JobDiff | 'failed' | null;
  /** Whether the first file shows its lines from the start. */
  readonly isFirstOpen?: boolean;
};

const words = (said: string) => <p className={css.words}>{said}</p>;

const counts = ({ added, removed }: ChangedFile) =>
  added === null || removed === null ? 'Binary' : <LineCounts added={added} removed={removed} />;

const fileRow = (file: ChangedFile, isOpen: boolean) => (
  <li key={file.path}>
    <Disclosure defaultExpanded={isOpen}>
      {({ isExpanded }) => (
        <>
          <Button slot="trigger" className={css.row}>
            <code className={css.path}>
              {file.oldPath !== undefined && `${file.oldPath} → `}
              {file.path}
            </code>{' '}
            <span className={css.counts}>{counts(file)}</span>
            <Icon name="chevron" />
          </Button>
          <DisclosurePanel>
            {isExpanded && (
              <div className={css.diff}>
                <DiffView file={file} />
              </div>
            )}
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  </li>
);

/** Changed files, each with how much changed in it. A file opens to its lines. */
export const FileRows = ({ diff, isFirstOpen = false }: FileRowsProps) => {
  if (diff === null) return null;
  if (diff === 'failed') return words('Could not load the changes');
  return (
    <>
      <ul aria-label="Changed files">
        {diff.files.map((file, index) => fileRow(file, isFirstOpen && index === 0))}
      </ul>
      {diff.isCut && words('Too big to show in full')}
    </>
  );
};
