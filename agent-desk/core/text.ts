/** Turning questions into words the search can compare. */

const STOP = new Set(
  ("a actually an and any anyone are as at be been being but by can could d did do does doing for from get gets getting give had has have he her hi hello him his how i if in into is it its just ll like m make may me might mine my of on one or our ours please re really s she should so some someone something such t tell than thank thanks that the their them then there these they thing things this those to too up us use using ve very want wants was we were what whats when where which who whom whose will with would you your yours know need needs let im id ill about offer offers provide provides able also possible help helps okay ok much many still ever only right way ways go going take takes sort sorts").split(" "),
);

/** "Café’s" → "cafes". Lower case, no accents or apostrophes. */
export const fold = (s: string) =>
  s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[’'‘`]/g, "").toLowerCase();

const undouble = (w: string) => (/([bdgklmnprt])\1$/.test(w) ? w.slice(0, -1) : w);

/** A light stemmer: plurals, -ing, -ed, and the final e or y. Enough to match "deliveries" with "delivered". */
export function stem(w: string): string {
  if (w.length <= 3 || /\d/.test(w)) return w;
  let s = w;
  if (/ies$/.test(s) && s.length > 4) s = s.slice(0, -3) + "y";
  else if (/(ss|x|z|ch|sh)es$/.test(s)) s = s.slice(0, -2);
  else if (/[^sui]s$/.test(s)) s = s.slice(0, -1);
  if (/[aeiouy].*ing$/.test(s) && s.length > 5) s = undouble(s.slice(0, -3));
  else if (/[aeiouy].*ed$/.test(s) && s.length > 4) s = undouble(s.slice(0, -2));
  if (s.length > 4) s = s.replace(/[ey]$/, "");
  return s;
}

/** Every word, stemmed, without the filler. */
export const words = (s: string): string[] =>
  fold(s)
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w))
    .map(stem);

export const slugify = (s: string) =>
  fold(s)
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120)
    .replace(/-+$/, "");

/** The same question asked twice should count as one. Filler and word endings don't matter; word order does. */
export const questionKey = (s: string) => {
  const plain = s.replace(/\[(email|number) removed\]/g, " ");
  return (words(plain).join(" ") || fold(plain).replace(/[^a-z0-9]+/g, " ").trim()).slice(0, 200);
};

export const MAX_QUESTION = 300;

/**
 * The question as we'll repeat it back and store it: plain words only. Links and markup go, so nobody can use the
 * address to put their own text or link on the page; emails and phone numbers go, so they're never stored.
 */
export function cleanQuestion(raw: string): string {
  return raw
    .slice(0, 2000)
    .normalize("NFC")
    .replace(/\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b/g, " [email removed] ")
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ")
    .replace(/\+?\d(?:[\s().-]*\d){7,}/g, " [number removed] ")
    .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/\[(email|number) removed\]/g, "\u0001$1\u0002")
    .replace(/[<>[\]{}|\\`*_#~=^"“”]/g, " ")
    .replace(/\u0001(email|number)\u0002/g, "[$1 removed]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, MAX_QUESTION)
    .trim();
}

/** "/ask/how-much-does-it-cost" → "how much does it cost". Leaves an address that already has spaces alone. */
export function questionFromPath(segment: string): string {
  let s = segment;
  try {
    s = decodeURIComponent(segment);
  } catch {
    // badly encoded: use it as it came
  }
  return /\s/.test(s.trim()) ? s : s.replace(/[-+]+/g, " ");
}
