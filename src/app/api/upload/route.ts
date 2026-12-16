import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import {
  detectImageType,
  validateImageFile,
  type DetectedImageType,
} from "~/lib/upload";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

const EXTENSIONS: Record<DetectedImageType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "uploads:create",
      identifier: currentUser.id,
      limit: 60,
      windowSeconds: 3600,
    });
    if (limited) return limited;

    const formData = await request.formData();
    const file = formData.get("file");
    if (!file || typeof file === "string") {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const validation = validateImageFile({
      type: file.type,
      size: file.size,
    });
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const detected = detectImageType(bytes);
    if (!detected) {
      return NextResponse.json(
        { error: "Conținutul fișierului nu este o imagine validă." },
        { status: 400 },
      );
    }

    const blob = await put(
      `uploads/${crypto.randomUUID()}.${EXTENSIONS[detected]}`,
      Buffer.from(bytes),
      {
        access: "public",
        contentType: detected,
        addRandomSuffix: false,
      },
    );
    return NextResponse.json({ url: blob.url });
  } catch (error) {
    console.error("Upload failed:", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
