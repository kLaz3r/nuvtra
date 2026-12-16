export function extractHashtags(content: string): string[] {
  const matches = content.matchAll(/#([\p{L}\p{N}_]+)/gu);
  const tags = new Set<string>();
  for (const match of matches) {
    const tag = match[1]?.toLowerCase();
    if (tag) tags.add(tag);
    if (tags.size >= 20) break;
  }
  return [...tags];
}
