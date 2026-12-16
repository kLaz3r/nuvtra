export function getDisplayName(
  name: string | null | undefined,
  username: string | null | undefined,
): string {
  const trimmed = name?.trim();
  if (trimmed) return trimmed;
  return username?.trim() ?? "";
}
