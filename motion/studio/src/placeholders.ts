/** Words still in [square brackets]: placeholders for the owner, which shouldn't go out. */
export function placeholders(data: unknown): string[] {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") for (const m of v.match(/\[[^\]]+\]/g) ?? []) found.add(m);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(data);
  return [...found];
}
