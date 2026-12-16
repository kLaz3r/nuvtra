import { NextResponse } from "next/server";
import { getAdminFromRequest } from "~/server/admin";
import { getDbMetrics } from "~/server/db/monitor";

export async function GET(request: Request) {
  const admin = await getAdminFromRequest(request);
  if (!admin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  return NextResponse.json(getDbMetrics());
}
