import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { reports } from "~/server/db/schema";
import { getAdminFromRequest } from "~/server/admin";

const STATUSES = ["open", "reviewed", "dismissed"] as const;

export async function POST(request: Request) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { reportId, status } = (await request.json()) as {
      reportId?: string;
      status?: (typeof STATUSES)[number];
    };
    if (!reportId || !status || !STATUSES.includes(status)) {
      return NextResponse.json(
        { error: "Invalid report update" },
        { status: 400 },
      );
    }
    const updated = await db
      .update(reports)
      .set({ status })
      .where(eq(reports.id, reportId))
      .returning({ id: reports.id });
    if (updated.length === 0) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }
    return NextResponse.json({ success: true, status });
  } catch (error) {
    console.error("Error updating report:", error);
    return NextResponse.json(
      { error: "Failed to update report" },
      { status: 500 },
    );
  }
}
