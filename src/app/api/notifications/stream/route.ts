import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { notifications } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
// Keep each stream short enough for serverless platforms; EventSource reconnects.
export const maxDuration = 30;

const STREAM_DURATION_MS = 25_000;
const POLL_INTERVAL_MS = 5_000;

async function unreadSignature(userId: string): Promise<string> {
  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      message: notifications.message,
      timestamp: notifications.timestamp,
    })
    .from(notifications)
    .where(
      and(
        eq(notifications.userId, userId),
        eq(notifications.isRead, false),
      ),
    )
    .orderBy(notifications.timestamp);
  return JSON.stringify(rows);
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        resolve();
      },
      { once: true },
    );
  });
}

export async function GET(request: Request) {
  const currentUser = await getUserFromRequest(request);
  if (!currentUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const encoder = new TextEncoder();
  const abortController = new AbortController();
  request.signal.addEventListener("abort", () => abortController.abort(), {
    once: true,
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      try {
        let lastSignature = await unreadSignature(currentUser.id);
        send("ready", { ok: true });
        const deadline = Date.now() + STREAM_DURATION_MS;

        while (
          !abortController.signal.aborted &&
          !request.signal.aborted &&
          Date.now() < deadline
        ) {
          await sleep(POLL_INTERVAL_MS, abortController.signal);
          if (abortController.signal.aborted || request.signal.aborted) break;
          const signature = await unreadSignature(currentUser.id);
          if (signature !== lastSignature) {
            lastSignature = signature;
            send("notifications", { changed: true });
          } else {
            send("ping", { at: Date.now() });
          }
        }
      } catch (error) {
        console.error("Notification stream error:", error);
      } finally {
        try {
          controller.close();
        } catch {
          // Stream already closed by the client.
        }
      }
    },
    cancel() {
      abortController.abort();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
