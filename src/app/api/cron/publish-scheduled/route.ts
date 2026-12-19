import { NextResponse } from "next/server";
import { env } from "~/env";
import { publishDueScheduledPosts } from "~/server/publish-scheduled";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const published = await publishDueScheduledPosts();
  return NextResponse.json({ published });
}
