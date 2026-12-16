function isManagedBlobUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.toLowerCase().endsWith(".public.blob.vercel-storage.com")
    );
  } catch {
    return false;
  }
}

/**
 * Deletes uploaded media owned by this app's Vercel Blob store.
 * External URLs are ignored, and failures are logged instead of failing the request.
 */
export async function deleteManagedBlobs(
  urls: Array<string | null | undefined>,
): Promise<void> {
  const targets = [
    ...new Set(
      urls.filter((url): url is string => Boolean(url) && isManagedBlobUrl(url!)),
    ),
  ];
  if (targets.length === 0 || !process.env.BLOB_READ_WRITE_TOKEN) return;
  try {
    const { del } = await import("@vercel/blob");
    await del(targets);
  } catch (error) {
    console.error("Failed to delete managed blobs:", error);
  }
}
