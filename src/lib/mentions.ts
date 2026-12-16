export function extractMentions(content: string): string[] {
  const matches = content.matchAll(/(?:^|[^A-Za-z0-9_@])@([A-Za-z0-9_]+)/g);
  const mentions = new Set<string>();
  for (const match of matches) {
    const username = match[1]?.toLowerCase();
    if (username) mentions.add(username);
    if (mentions.size >= 20) break;
  }
  return [...mentions];
}
