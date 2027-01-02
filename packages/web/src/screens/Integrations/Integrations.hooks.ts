import { useState } from 'react';

import { useIntegrations as useAll } from '@/data/useLeo';

/** One of them at a time has its settings on screen. */
export const useIntegrations = () => {
  const all = useAll();
  const [openId, setOpenId] = useState<string | null>(null);
  return {
    rows: (all ?? []).map((integration) => ({
      integration,
      isOpen: integration.id === openId,
      onOpenChange: (isOpen: boolean) => {
        setOpenId(isOpen ? integration.id : null);
      },
    })),
  };
};
