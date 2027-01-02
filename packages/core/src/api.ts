import type { Activity } from './activity';
import type { AskKind, InboxItem } from './ask';
import type { ControlProblems } from './controls';
import type { PlanUsage } from './executor';
import type { FoundInput } from './integration';
import type { IntegrationsMessage } from './integrationApi';
import type { Job, JobTemplate } from './job';
import type { Step } from './step';

/** What the server sends the web: what the screens show, and no prompts or step definitions. */

export type StepSummary = {
  /** The step's key in its template. */
  readonly key: string;
  readonly name: string;
  readonly type: Step['type'];
  /** A few words about it: an agent's model, a script's commands, the integration of an action by its id. */
  readonly about?: string;
};

export type TemplateSummary = Pick<JobTemplate, 'name' | 'title'> & {
  /** In order. */
  readonly steps: readonly StepSummary[];
};

/** What a job wants from the owner: `ask` is the question in a line. */
export type AskSummary = { readonly kind: AskKind; readonly ask: string };

/** Something a job was given, such as a ticket. */
export type JobInput = FoundInput & {
  /** `github.repository` */
  readonly type: string;
};

export type JobSummary = Pick<Job, 'id' | 'status' | 'currentStep' | 'commit'> & {
  readonly name: string;
  /** Where the job came from: the first of its inputs. */
  readonly source: JobInput | null;
  /** The short name of the repository it works in. */
  readonly repository: string | null;
  readonly template: Pick<JobTemplate, 'name' | 'title'>;
  /** The most times the job has entered any one step. */
  readonly round: number;
  readonly maxRounds: number;
  readonly waitingOn: AskSummary | null;
  /** What its agents have used so far, without what they read from the cache again and again. */
  readonly tokens: number;
  /** ISO times. */
  readonly startedAt: string;
  readonly updatedAt: string;
  /** The last event the summary knows of. Of two summaries, the one with the higher is newer. */
  readonly seq: number;
};

/** A view of the jobs that the owner saved. */
export type SavedView = {
  readonly id: string;
  readonly name: string;
  /** Its filters and display options, as the web writes them in an address. Only the web reads it. */
  readonly query: string;
};

/** An open item of the inbox, and where it comes from. */
export type InboxEntry = InboxItem & {
  /** The names of its job and of the step that asks. */
  readonly jobName: string;
  readonly stepName: string;
};

export type SpecBlock =
  | { readonly kind: 'heading' | 'text' | 'code'; readonly text: string }
  | { readonly kind: 'points'; readonly points: readonly string[] };

/** What the job sets out to build: a Markdown file, in the parts that the web shows. */
export type Spec = readonly SpecBlock[];

export type JobDetail = {
  readonly summary: JobSummary;
  /** The steps of the job's own copy of its template. */
  readonly steps: TemplateSummary['steps'];
  /** Newest first. */
  readonly activity: readonly Activity[];
  /** What the owner said that no agent has read yet: the `seq` of each line. */
  readonly unread: readonly number[];
  readonly inputs: readonly JobInput[];
  /** What it waits for. Null while it needs nothing. */
  readonly item: InboxItem | null;
  readonly controls: ControlProblems;
};

export type DiffLine = {
  readonly kind: 'context' | 'add' | 'delete';
  /** Its number in the file before the change, and after. Null where it isn't there. */
  readonly old: number | null;
  readonly new: number | null;
  readonly text: string;
};

export type ChangedFile = {
  readonly path: string;
  /** Where a renamed file was. */
  readonly oldPath?: string;
  readonly status: 'added' | 'modified' | 'deleted' | 'renamed';
  /** How many lines. Null for a binary file. */
  readonly added: number | null;
  readonly removed: number | null;
  /** Each is lines in a row. Null for a file that is binary or too long to show. */
  readonly hunks: readonly (readonly DiffLine[])[] | null;
};

/** What a job changed, from the commit it started at to its last one. Or what one of its runs did. */
export type JobDiff = {
  readonly files: readonly ChangedFile[];
  /** Whether there is more than this: other files, or hunks of files that have none here. */
  readonly isCut: boolean;
};

/** What `POST /api/jobs` takes. It answers with the `id` of the job it started. */
export type NewJob = {
  /** The template's slug. */
  readonly template: string;
  /** What to give it, such as `LIN-482`, by the names of the template's inputs. */
  readonly inputs: Readonly<Record<string, readonly string[]>>;
};

/** What `POST /api/jobs/local` takes: a job that needs no outside service. */
export type NewLocalJob = Pick<NewJob, 'template'> & {
  /** The folder of a git repository on this machine. */
  readonly repository: string;
  readonly name: string;
  /** What to do, in Markdown. */
  readonly task: string;
};

/** Something happened to a job: what it is now, and what the event adds to its screen. */
export type JobMessage = {
  readonly type: 'job';
  readonly job: JobSummary;
  readonly activity: Activity | null;
  /** All that the owner said and no agent has read yet, as in `JobDetail`. */
  readonly unread: readonly number[];
  /** What the job waits for now. */
  readonly item: InboxItem | null;
  readonly controls: ControlProblems;
  /** What it tells of the owner's plan. Null when it tells nothing. */
  readonly plan: PlanUsage | null;
};

/** What `/api/events` sends. The id of a job's message is the `seq` of the event it tells of. */
export type StreamMessage = JobMessage | IntegrationsMessage;
