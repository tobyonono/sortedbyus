import { readFileSync } from "node:fs";
import { factsFrom, searchFor } from "../../../src/lib/agent-desk.ts";
import { choose } from "../../core/answer.ts";
import { cleanQuestion } from "../../core/text.ts";
import type { Case } from "./questions.ts";

export const content = factsFrom(JSON.parse(readFileSync(new URL("./content.json", import.meta.url), "utf8")));
const search = searchFor(content.facts);

export async function score(cases: Case[]) {
  const rows = [];
  for (const [question, ok, previous] of cases) {
    const hits = await search.find(cleanQuestion(question), previous);
    const a = choose(hits);
    const shown = [a.main, ...a.also].flatMap((h) => (h ? [h.fact.id] : []));
    rows.push({
      question,
      result: a.result,
      coverage: a.main?.coverage ?? 0,
      top: hits.slice(0, 3).map((h) => `${h.fact.id} ${h.score.toFixed(1)}/${h.coverage.toFixed(2)}`),
      known: ok !== null,
      /** First passage is right and given as an answer. */
      first: ok !== null && a.result === "answered" && ok.includes(shown[0]),
      /** A right passage is among those shown, even if labelled only as the nearest. */
      shown: ok !== null && shown.some((id) => ok.includes(id)),
      /** Claimed an answer it doesn't have. */
      invented: ok === null && a.result === "answered",
      /** Gave a wrong passage as if it were the answer. */
      misled: ok !== null && a.result === "answered" && !shown.some((id) => ok.includes(id)),
    });
  }
  const known = rows.filter((r) => r.known);
  const count = (k: "first" | "shown" | "invented" | "misled") => rows.filter((r) => r[k]).length;
  return { rows, known: known.length, unknown: rows.length - known.length, first: count("first"), shown: count("shown"), invented: count("invented"), misled: count("misled") };
}
