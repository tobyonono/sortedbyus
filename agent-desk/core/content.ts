import type { DeskContent, Fact, Held } from "./types.ts";
import { slugify } from "./text.ts";

/** Text in [square brackets] is a note to the owner, so whatever it sits in isn't settled yet. */
export const hasPlaceholder = (s: string) => /\[[^\]]+\]/.test(s);

/**
 * Gathers facts from a site's content. A passage with a [placeholder] in it is held back whole, because the words
 * around the brackets usually depend on what goes in them. The same question said twice is kept once: first in wins.
 */
export function collect() {
  const facts: Fact[] = [];
  const held: Held[] = [];
  const taken = new Set<string>();
  const add = (fact: Fact, hold?: string) => {
    const answer = fact.answer?.trim();
    const question = fact.question?.trim();
    if (!answer || !question) return;
    const f = { ...fact, question, answer };
    const reason = hold ?? (hasPlaceholder(answer) || hasPlaceholder(question) ? "Has a note in [square brackets]" : null);
    if (reason) {
      held.push({ ...f, reason });
      return;
    }
    const key = slugify(question);
    if (taken.has(key)) return;
    taken.add(key);
    facts.push(f);
  };
  return { add, done: (contact: string[], map?: string): DeskContent => ({ facts, held, contact, map: map && !hasPlaceholder(map) ? map : undefined }) };
}
