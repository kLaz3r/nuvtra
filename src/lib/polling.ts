/**
 * Runs a polling task while the tab is visible. Pauses when the tab is hidden
 * and refreshes immediately when it becomes visible again. Prevents overlapping
 * requests.
 */
export function startVisibilityAwarePolling(
  task: () => void | Promise<void>,
  intervalMs: number,
): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight = false;

  const run = async () => {
    if (stopped || inFlight || document.visibilityState === "hidden") return;
    inFlight = true;
    try {
      await task();
    } catch {
      // Individual tasks handle their own errors; keep polling.
    } finally {
      inFlight = false;
    }
  };

  const schedule = () => {
    if (stopped) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      void run().finally(schedule);
    }, intervalMs);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "visible") {
      void run().finally(schedule);
    } else if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };

  document.addEventListener("visibilitychange", onVisibilityChange);
  void run().finally(schedule);

  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
