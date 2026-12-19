type Listener = () => void;

let source: EventSource | null = null;
const listeners = new Set<Listener>();

function notify() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // A broken listener must not break other subscribers.
    }
  }
}

function connect() {
  if (source || typeof EventSource === "undefined") return;
  source = new EventSource("/api/notifications/stream");
  source.addEventListener("notifications", notify);
  source.onerror = () => {
    // EventSource reconnects automatically; nothing else to do here.
  };
}

function disconnectIfIdle() {
  if (listeners.size > 0) return;
  source?.close();
  source = null;
}

/**
 * Subscribe to lightweight notification change events delivered over SSE.
 * Returns an unsubscribe function. Falls back gracefully when EventSource is
 * unavailable (callers keep a low-frequency polling fallback).
 */
export function subscribeToNotificationEvents(listener: Listener): () => void {
  listeners.add(listener);
  connect();
  return () => {
    listeners.delete(listener);
    disconnectIfIdle();
  };
}
