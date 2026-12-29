// One request at a time, with a bounded rate and one merged follow-up for bursts.
export function createCustomerLoader(
  fetcher,
  { gap = 1500, now = Date.now, schedule = setTimeout, cancel = clearTimeout } = {},
) {
  let running = false,
    stopped = false,
    timer = null,
    nextAt = 0,
    waiting = [];
  function plan() {
    if (stopped || running || timer !== null || !waiting.length) return;
    timer = schedule(run, Math.max(0, nextAt - now()));
  }
  async function run() {
    timer = null;
    if (stopped) return;
    running = true;
    const batch = waiting;
    waiting = [];
    nextAt = now() + gap;
    try {
      const result = await fetcher();
      batch.forEach(({ resolve }) => resolve(result));
    } catch (error) {
      if (error.status === 429)
        nextAt = Math.max(nextAt, now() + Math.max(1, error.retryAfter || 5) * 1000);
      batch.forEach(({ reject }) => reject(error));
    } finally {
      running = false;
      plan();
    }
  }
  return {
    request() {
      if (stopped) return Promise.resolve(null);
      return new Promise((resolve, reject) => {
        waiting.push({ resolve, reject });
        plan();
      });
    },
    dispose() {
      stopped = true;
      if (timer !== null) cancel(timer);
      waiting.forEach(({ resolve }) => resolve(null));
      waiting = [];
    },
  };
}
