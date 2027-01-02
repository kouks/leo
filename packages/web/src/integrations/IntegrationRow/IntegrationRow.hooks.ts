import { useRef, useState } from 'react';

import { useIntegrationChange } from '@/data/useLeo';

import type { IntegrationRowProps } from './IntegrationRow';

export const useIntegrationRow = ({ integration, onOpenChange }: IntegrationRowProps) => {
  const { id, isEnabled } = integration;
  const change = useIntegrationChange();
  const button = useRef<HTMLButtonElement>(null);
  /** What the owner wants, until Leo has answered. Leo may ask the service first. */
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const switchTo = async (isOn: boolean) => {
    setWanted(isOn);
    setProblem(null);
    const refused = await change(id, { isEnabled: isOn });
    setWanted(null);
    setProblem(refused?.error ?? null);
  };

  return {
    button,
    isOn: wanted ?? isEnabled,
    problem,
    handleSwitch: (isOn: boolean) => {
      if (wanted === null) void switchTo(isOn);
    },
    handleSave: async (config: Readonly<Record<string, string>>) => {
      const refused = await change(id, { config });
      if (refused !== null) return refused;
      setProblem(null);
      // The form goes, and the focus with it.
      button.current?.focus();
      onOpenChange(false);
      return null;
    },
  };
};
