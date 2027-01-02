import type { DatabaseSync } from 'node:sqlite';

/** What the owner set for an integration. */
export type IntegrationSetting = {
  readonly isEnabled: boolean;
  /** Its tokens and settings. Only the engine reads them. */
  readonly config: Readonly<Record<string, unknown>>;
};

export type IntegrationSettings = {
  /** Off and empty for an integration that the owner never touched. */
  readonly get: (id: string) => IntegrationSetting;
  readonly set: (id: string, setting: IntegrationSetting) => void;
};

type Row = { readonly enabled: number; readonly config: string };

export const createIntegrationSettings = (db: DatabaseSync): IntegrationSettings => {
  const read = db.prepare('select enabled, config from integrations where id = ?');
  const write = db.prepare(
    `insert into integrations (id, enabled, config) values (?, ?, ?)
     on conflict (id) do update set enabled = excluded.enabled, config = excluded.config`,
  );
  return {
    get: (id) => {
      const row = read.get(id) as Row | undefined;
      if (row === undefined) return { isEnabled: false, config: {} };
      const config = JSON.parse(row.config) as IntegrationSetting['config'];
      return { isEnabled: row.enabled === 1, config };
    },
    set: (id, { isEnabled, config }) => {
      write.run(id, Number(isEnabled), JSON.stringify(config));
    },
  };
};
