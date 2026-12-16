export function getDisplayName(
  name: string | null | undefined,
  username: string | null | undefined,
): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  return username?.trim() ?? "";
}

// Better Auth requires an email internally; accounts are identified by handle.
export function handleToEmail(handle: string): string {
  const normalized = handle.trim().toLowerCase();
  const hex = Array.from(new TextEncoder().encode(normalized))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex}@nuvtra.local`;
}
