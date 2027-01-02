import { useState } from 'react';

import { useIntegrations, useQueue, useTemplates } from '@/data/useLeo';
import { cameFrom } from '@/navigation';

export const useNewJob = () => {
  const templates = useTemplates();
  const integrations = useIntegrations();
  const ahead = useQueue();
  const [back] = useState(cameFrom);
  return {
    form: templates && integrations ? { templates, integrations, ahead, back } : null,
  };
};
