/** Adapt asynchronous handlers to browser and React callbacks that ignore return values. */
export function handleAsync<Args extends unknown[]>(action: (...args: Args) => Promise<unknown>) {
  return (...args: Args): void => {
    void action(...args).catch((cause: unknown) => globalThis.reportError(cause));
  };
}
