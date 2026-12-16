import { getUnreadNotifications } from "~/lib/notifications";
import { getUserFromRequest } from "~/server/session";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const currentUser = await getUserFromRequest(request);
  if (!currentUser) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  let cleanup: () => void = () => undefined;

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const timer: { id?: ReturnType<typeof setInterval> } = {};
      let lastPayload = "";

      const stop = () => {
        if (closed) return;
        closed = true;
        if (timer.id) clearInterval(timer.id);
        request.signal.removeEventListener("abort", stop);
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      };
      cleanup = stop;
      request.signal.addEventListener("abort", stop);

      const send = async () => {
        if (closed) return;
        try {
          const rows = await getUnreadNotifications(currentUser.id);
          if (closed) return;
          const payload = JSON.stringify(rows);
          if (payload !== lastPayload) {
            lastPayload = payload;
            controller.enqueue(
              encoder.encode(`event: notifications\ndata: ${payload}\n\n`),
            );
          }
        } catch (error) {
          console.error("Error streaming notifications:", error);
        }
      };

      controller.enqueue(encoder.encode(": connected\n\n"));
      void send();
      timer.id = setInterval(() => void send(), 2000);
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
