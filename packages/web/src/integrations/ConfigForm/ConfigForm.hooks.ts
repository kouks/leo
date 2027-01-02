import { type SubmitEvent, useEffect, useRef, useState } from 'react';

import type { ConfigField } from '@leo/core/integrationApi';
import type { Problem } from '@leo/core/problem';

import type { ConfigInputProps } from '../ConfigInput/ConfigInput';
import type { ConfigFormProps } from './ConfigForm';

type Config = Readonly<Record<string, string>>;

/** Leo has a secret that it doesn't show, and keeps it unless there is another. */
const sentOf = (fields: readonly ConfigField[], typed: Config): Config => {
  const isKept = ({ name, kind, isStored }: ConfigField) =>
    kind === 'secret' && isStored && (typed[name] ?? '') === '';
  const sent = fields.filter((field) => !isKept(field));
  return Object.fromEntries(sent.map(({ name, value }) => [name, typed[name] ?? value ?? '']));
};

/** Saves one thing at a time. */
const useSaving = (onSave: ConfigFormProps['onSave']) => {
  const [problem, setProblem] = useState<Problem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isBusy = useRef(false);
  /** Returns whether it was saved. */
  const save = async (config: Config): Promise<boolean> => {
    if (isBusy.current) return false;
    isBusy.current = true;
    setIsSaving(true);
    const refused = await onSave(config);
    isBusy.current = false;
    setIsSaving(false);
    setProblem(refused);
    return refused === null;
  };
  return { problem, isSaving, save };
};

export const useConfigForm = ({ fields, onSave }: ConfigFormProps) => {
  /** What the owner typed since the last time they saved. */
  const [typed, setTyped] = useState<Config>({});
  const { problem, isSaving, save } = useSaving(onSave);
  const form = useRef<HTMLFormElement>(null);

  // What is wrong with a field is read out once the focus is there.
  useEffect(() => {
    form.current?.querySelector<HTMLElement>('[data-invalid] :is(input, button)')?.focus();
  }, [problem]);

  const handleSubmit = (event: SubmitEvent) => {
    event.preventDefault();
    void save(sentOf(fields, typed)).then((isSaved) => {
      if (isSaved) setTyped({});
    });
  };

  const inputs = fields.map((field): ConfigInputProps => {
    const { name, value } = field;
    return {
      field,
      value: typed[name] ?? value ?? '',
      problem: problem?.fields?.[name] ?? null,
      onChange: (next) => {
        setTyped((others) => ({ ...others, [name]: next }));
      },
      onRemove: () => {
        void save({ [name]: '' });
      },
    };
  });
  const general = problem?.fields === undefined ? problem?.error : undefined;
  return { form, inputs, problem: general, isSaving, handleSubmit };
};
