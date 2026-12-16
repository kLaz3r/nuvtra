import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import sharp from "sharp";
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

const MAX_PIXELS = 40_000_000;
const MAX_DIMENSION = 8192;
const MAX_OUTPUT_DIMENSION = 2048;

async function reencodeImage(
  bytes: Uint8Array,
  detected: DetectedImageType,
): Promise<Buffer | null> {
  try {
    const input = Buffer.from(bytes);
    const animated = detected === "image/gif";
    const metadata = await sharp(input, { animated, failOn: "error" }).metadata();
    if (!metadata.width || !metadata.height) return null;
    if (
      metadata.width > MAX_DIMENSION ||
      metadata.height > MAX_DIMENSION ||
      metadata.width * metadata.height > MAX_PIXELS
    ) {
      return null;
    }
    // Re-encoding normalizes dimensions and strips EXIF/GPS metadata.
    const pipeline = sharp(input, { animated, failOn: "error" })
      .rotate()
      .resize({
        width: MAX_OUTPUT_DIMENSION,
        height: MAX_OUTPUT_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      });
    let output: Buffer;
    /* eslint-disable @typescript-eslint/no-unsafe-assignment */
    switch (detected) {
      case "image/jpeg":
        output = await pipeline
          .flatten({ background: "#ffffff" })
          .jpeg({ quality: 85, mozjpeg: true })
          .toBuffer();
        break;
      case "image/png":
        output = await pipeline.png({ compressionLevel: 9 }).toBuffer();
        break;
      case "image/webp":
        output = await pipeline.webp({ quality: 85 }).toBuffer();
        break;
      case "image/gif":
        output = await pipeline.gif().toBuffer();
        break;
    }
    /* eslint-enable @typescript-eslint/no-unsafe-assignment */
    return output;
  } catch {
    return null;
  }
}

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

    const processed = await reencodeImage(bytes, detected);
    if (!processed) {
      return NextResponse.json(
        {
          error:
            "Imaginea nu a putut fi procesată sau are dimensiuni prea mari.",
        },
        { status: 400 },
      );
    }

    const blob = await put(
      `uploads/${crypto.randomUUID()}.${EXTENSIONS[detected]}`,
      processed,
      {
        access: "public",
        contentType: detected,
        addRandomSuffix: false,
      },
    );
    return NextResponse.json({ url: blob.url });
  } catch (error) {
    console.error(
      "Upload failed:",
      error instanceof Error ? error.message : "unknown",
    );
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
