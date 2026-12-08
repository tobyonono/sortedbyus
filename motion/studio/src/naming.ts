// Names that follow the copy. A new composition or piece is called after its own words
// ("Flowers for Mum in Lekki. She loves yellow.") until someone names it.

const read = (data: Record<string, unknown>, path: string): string[] => {
  const [key, ...rest] = path.split(".");
  const value = data[key];
  if (!rest.length) return typeof value === "string" ? [value] : [];
  if (!Array.isArray(value)) return [];
  const items = /^\d+$/.test(rest[0]) ? [value[Number(rest[0])]] : value;
  const field = rest[rest.length - 1];
  return items.map((it) => (it && typeof it === "object" ? (it as Record<string, unknown>)[field] : "")).filter((v): v is string => typeof v === "string");
};

/** The name taken from `nameFrom`'s fields, cut at a word; `fallback` when they are empty. */
export function autoTitle(fallback: string, nameFrom: string[] | undefined, data: unknown): string {
  const words = (nameFrom ?? [])
    .flatMap((path) => read(data as Record<string, unknown>, path))
    .join(" ")
    .replace(/[“”"]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!words) return fallback;
  if (words.length <= 46) return words;
  const cut = words.slice(0, 46);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), 24)).replace(/[.,;:]$/, "")}…`;
}

/** Whether a stored title is someone's own. Ones from before names followed the copy count as named unless they're still the template's name. */
export const isNamed = (stored: { named?: boolean; title?: string }, templateName: string) => stored.named ?? !(stored.title ?? "").startsWith(templateName);
