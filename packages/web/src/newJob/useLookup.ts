import { useEffect, useState } from 'react';

import { createLookup } from './lookup';

/** Asks Leo while the owner types, for as long as the component is there. */
export const useLookup = () => {
  const [lookup] = useState(createLookup);
  useEffect(() => lookup.forget, [lookup]);
  return lookup;
};
