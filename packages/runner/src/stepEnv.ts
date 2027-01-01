/** What a step's processes get of Leo's own environment. Anything else may be a secret. */
const PASSED_ON = ['PATH', 'LANG'];

/** Where every step's environment starts. `home` keeps it off the owner's settings and logins. */
export const stepEnv = (env: NodeJS.ProcessEnv, home: string): Record<string, string> => {
  const passedOn = PASSED_ON.flatMap((name) => {
    const value = env[name];
    return value === undefined ? [] : [[name, value] as const];
  });
  return { ...Object.fromEntries(passedOn), HOME: home };
};
