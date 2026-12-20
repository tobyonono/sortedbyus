import type { CreateSearch, Fact, Hit } from "./types.ts";
import { fold, stem, words } from "./text.ts";

export type SearchOptions = {
  /** Words that mean the same here: [["cost", "price", "fee"]]. Matches count for less than the word itself. */
  synonyms?: string[][];
  /** Phrases to read as other words before searching: [["money back", "refund"]]. */
  phrases?: [string | RegExp, string][];
  /** The brand's name, however it's written. It's in most questions and says nothing about what's being asked. */
  ignore?: string[];
};

/** Words that say little about the subject. They still count, but missing one hardly matters. */
const LIGHT = new Set(
  "accept actual arrange ask big book buy check client create currently customer day deal different easy empty everything example exact find first friend happen handle huge include kind large live long look new normal number order organise organize owner pay people person possible question real really request run send service small specific start stuff sure talk time today tomorrow type use usual visit work year"
    .split(" ")
    .map(stem),
);
const LIGHT_WEIGHT = 0.4;

const WEIGHT = { question: 4, alts: 3, topic: 1.2, answer: 1, keywords: 0.8 } as const;
type Field = keyof typeof WEIGHT;
const FIELDS = Object.keys(WEIGHT) as Field[];
/** Saturation and length normalisation, the usual BM25 values. */
const K = 1.2;
const B = 0.5;
const SYNONYM = 0.7;
/** How much the question before this one counts when it's a follow-up. */
const PREVIOUS = 0.3;

/**
 * In-memory BM25 over the fields above. The facts are small (a site's worth of passages), so there is no index to
 * keep in step with the content: it's rebuilt whenever the content is read again.
 */
export function keywordSearch(options: SearchOptions = {}): CreateSearch {
  const alike = new Map<string, Set<string>>();
  for (const group of options.synonyms ?? []) {
    const stems = group.map((w) => stem(fold(w)));
    for (const a of stems) {
      const set = alike.get(a) ?? new Set<string>();
      for (const b of stems) if (b !== a) set.add(b);
      alike.set(a, set);
    }
  }
  const phrases = [...(options.ignore ?? []).map((name) => [name, ""] as const), ...(options.phrases ?? [])].map(([from, to]) => [from instanceof RegExp ? from : new RegExp(`\\b${fold(from).replace(/ /g, "[\\s-]+")}\\b`, "g"), ` ${to} `] as const);
  /** Both sides go through the same phrases, so "same day" in a question meets "same-day" in an answer. */
  const read = (text: string) => words(phrases.reduce((s, [from, to]) => s.replace(from, to), fold(text)));
  const terms = (q: string) => [...new Set(read(q))];

  return (facts: Fact[]) => {
    const text = (f: Fact, field: Field) => (field === "alts" ? (f.alts ?? []).join(" ") : (f[field] ?? ""));
    const docs = facts.map((fact) => {
      const counts = Object.fromEntries(
        FIELDS.map((field) => {
          const m = new Map<string, number>();
          for (const w of read(text(fact, field))) m.set(w, (m.get(w) ?? 0) + 1);
          return [field, m];
        }),
      ) as Record<Field, Map<string, number>>;
      const length = FIELDS.reduce((n, field) => n + [...counts[field].values()].reduce((a, b) => a + b, 0), 0);
      return { fact, counts, length };
    });
    const average = docs.reduce((n, d) => n + d.length, 0) / (docs.length || 1) || 1;
    const seenIn = new Map<string, number>();
    for (const d of docs) for (const w of new Set(FIELDS.flatMap((f) => [...d.counts[f].keys()]))) seenIn.set(w, (seenIn.get(w) ?? 0) + 1);
    const rarity = (w: string) => {
      const n = seenIn.get(w) ?? 0;
      return Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
    };

    /** How strongly a document answers to one word, and whether it says it at all. */
    const strength = (d: (typeof docs)[number], w: string) => {
      const tf = FIELDS.reduce((n, f) => n + WEIGHT[f] * (d.counts[f].get(w) ?? 0), 0);
      if (!tf) return null;
      const norm = 1 - B + (B * d.length) / average;
      const inHeading = d.counts.question.has(w) || d.counts.alts.has(w) || d.counts.topic.has(w);
      return { score: (rarity(w) * tf * (K + 1)) / (tf + K * norm), says: inHeading ? 1 : 0.85 };
    };
    const best = (d: (typeof docs)[number], w: string) => {
      let score = 0;
      let says = 0;
      const own = strength(d, w);
      if (own) ({ score, says } = own);
      for (const s of alike.get(w) ?? []) {
        const other = strength(d, s);
        if (!other) continue;
        score = Math.max(score, other.score * SYNONYM);
        says = Math.max(says, other.says * 0.9);
      }
      return { score, says };
    };

    return {
      find(question, previous) {
        let asked = terms(question);
        let before = previous ? terms(previous).filter((w) => !asked.includes(w)) : [];
        // "And how long?" has nothing to search on by itself: the question before it carries the subject.
        if (!asked.length) [asked, before] = [before, []];
        if (!asked.length) return [];
        const weigh = (w: string) => (LIGHT.has(w) ? LIGHT_WEIGHT : 1);
        const worth = asked.map((w) => weigh(w) * Math.max(rarity(w), ...[...(alike.get(w) ?? [])].filter((s) => seenIn.has(s)).map((s) => rarity(s) * 0.9)));
        const total = worth.reduce((a, b) => a + b, 0) || 1;
        // "How many people work there?" is all light words: a match on those alone is a hint, never an answer.
        const certainty = asked.every((w) => LIGHT.has(w)) ? 0.5 : 1;
        const hits: Hit[] = [];
        for (const d of docs) {
          let score = 0;
          let covered = 0;
          asked.forEach((w, i) => {
            const m = best(d, w);
            score += weigh(w) * m.score;
            covered += worth[i] * m.says;
          });
          if (!score) continue;
          for (const w of before) score += PREVIOUS * best(d, w).score;
          // Two facts can share a word; the one that covers more of the question should win.
          const coverage = (covered / total) * certainty;
          hits.push({ fact: d.fact, score: score * (0.4 + 0.6 * coverage) * (d.fact.boost ?? 1), coverage });
        }
        return hits.sort((a, b) => b.score - a.score);
      },
    };
  };
}
