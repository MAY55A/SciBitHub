/**
 * Wraps an async task so that it runs at most once at a time.
 * Calls made while a previous call is still in flight are ignored and
 * resolve to `false`; a call that runs resolves to `true`.
 */
export function createSingleFlight<T>(task: (arg: T) => Promise<void>) {
  let running = false;

  return async (arg: T): Promise<boolean> => {
    if (running) return false;
    running = true;
    try {
      await task(arg);
      return true;
    } finally {
      running = false;
    }
  };
}
