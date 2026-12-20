import type { Fact, Held, Hit, Result } from "../core/types.ts";
import type { LogRow, Unanswered } from "../core/log.ts";

export type Log = {
  totals: { questions: number; conversations: number; answered: number; followUps: number } | null;
  visitors: { visitor: string; kind: string; questions: number }[];
  unanswered: Unanswered[];
  questions: LogRow[];
  conversations: LogRow[][];
};
export type Answers = { facts: Fact[]; held: Held[] };
export type Tried = { question: string; result: Result; passages: Hit[] };

export class DeskError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

/** The site's side of the tab. `url` is where the site serves desk.admin ("/api/desk"). */
export function deskApi(url: string, key: string) {
  const call = async <T,>(query: Record<string, string>, body?: unknown): Promise<T> => {
    const target = new URL(url, window.location.href);
    for (const [k, v] of Object.entries(query)) target.searchParams.set(k, v);
    const res = await fetch(target, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${key}`, ...(body ? { "Content-Type": "application/json" } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    }).catch(() => {
      throw new DeskError("offline");
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new DeskError((data as { error?: string }).error ?? "failed");
    return data as T;
  };
  return {
    log: (days: number, crawlers: boolean) => call<Log>({ view: "log", days: String(days), crawlers: crawlers ? "1" : "0" }),
    answers: () => call<Answers>({ view: "answers" }),
    tryOut: (q: string) => call<Tried>({ view: "try", q }),
    review: (questionKey: string, status: "ignored" | "answered" | "open") => call<{ ok: true }>({}, { key: questionKey, status }),
  };
}
export type DeskApi = ReturnType<typeof deskApi>;
