import type { DeskConfig, DeskContent, Hit, Runtime, Search } from "./types.ts";
import { allPage, answerPage, choose, indexPage } from "./answer.ts";
import { cleanQuestion, questionFromPath, questionKey, slugify } from "./text.ts";
import { keywordSearch } from "./search.ts";
import { identify } from "./visitor.ts";
import { conversationSoFar, conversations, deleteOlderThan, latest, review, saveQuestion, summary, unanswered, unreview, type NewRow } from "./log.ts";

const TEXT = "text/plain; charset=utf-8";
const CONVERSATION = /^[a-z0-9]{10}$/;

const text = (body: string, status = 200, headers: Record<string, string> = {}) =>
  // never stored by a shared cache: every question should reach the desk, and an answer names its own conversation
  new Response(body, { status, headers: { "Content-Type": TEXT, "Cache-Control": "private, no-store", ...headers } });
/** Kept out of search results: answers repeat the site's own pages, and their addresses never run out. */
const UNLISTED = { "X-Robots-Tag": "noindex" };

function newConversation() {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map((b) => (b % 36).toString(36)).join("");
}

/** Compares digests, so the time taken says nothing about how much of the key was right. */
async function sameKey(a: string, b: string) {
  const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  return x.reduce((diff, v, i) => diff | (v ^ y[i]), 0) === 0;
}

export function createDesk(config: DeskConfig) {
  const createSearch = config.createSearch ?? keywordSearch();
  const keepFor = (config.cacheSeconds ?? 60) * 1000;
  const keepDays = config.keepDays ?? 180;
  type Loaded = { content: DeskContent; search: Search; slugs: Map<string, DeskContent["facts"][number]>; at: number };
  let loaded: Loaded | null = null;

  async function load(now = Date.now()): Promise<Loaded> {
    if (loaded && now - loaded.at < keepFor) return loaded;
    try {
      const content = await config.load();
      loaded = { content, search: createSearch(content.facts), slugs: new Map(content.facts.map((f) => [slugify(f.question), f])), at: now };
    } catch (err) {
      // The content store is unreachable: the last answers we read are better than none.
      if (!loaded) throw err;
      console.error("Agent desk: using the last content read", String(err));
    }
    return loaded;
  }

  async function find(question: string, previous?: string) {
    const { content, search, slugs } = await load();
    const hits = await search.find(question, previous);
    const exact = slugs.get(slugify(question));
    if (exact) {
      const top: Hit = { fact: exact, score: Math.max(1, hits[0]?.score ?? 0) * 1.5, coverage: 1 };
      const all = [top, ...hits.filter((h) => h.fact.id !== exact.id)];
      return { content, hits: all, answer: choose(all), exact };
    }
    return { content, hits, answer: choose(hits), exact: undefined };
  }

  /** Splits /ask/... into what's being asked for. */
  function route(url: URL) {
    const rest = url.pathname.slice(config.basePath.length).split("/").filter(Boolean);
    const typed = url.searchParams.get("q");
    if (rest[0] === "c") {
      if (!CONVERSATION.test(rest[1] ?? "")) return { page: "lost" as const };
      const q = typed ?? (rest.length > 2 ? questionFromPath(rest.slice(2).join(" ")) : "");
      return q ? { page: "answer" as const, question: q, conversation: rest[1] } : { page: "index" as const };
    }
    if (typed) return { page: "answer" as const, question: typed };
    if (!rest.length) return { page: "index" as const };
    if (rest.length === 1 && rest[0] === "all") return { page: "all" as const };
    return { page: "answer" as const, question: questionFromPath(rest.join(" ")) };
  }

  /** Answers a request under basePath. */
  async function handle(req: Request, rt: Runtime = {}): Promise<Response> {
    const url = new URL(req.url);
    const { origin } = url;
    const go = route(url);
    const lost = () => text(`We can’t read that address. Start at ${origin}${config.basePath}\n`, 404);
    if (go.page === "lost") return lost();
    try {
      if (go.page !== "answer") {
        const { content } = await load();
        const page = { config, content, origin };
        const cache = { "Cache-Control": "public, max-age=60" };
        // The front page may be listed: searching is how most assistants would come across it.
        return go.page === "all" ? text(allPage(page), 200, { ...cache, ...UNLISTED }) : text(indexPage(page), 200, url.pathname === config.basePath ? cache : { ...cache, ...UNLISTED });
      }

      const question = cleanQuestion(go.question);
      if (!/\p{L}{2}/u.test(question.replace(/\[(email|number) removed\]/g, ""))) return lost();
      if (rt.allow && !(await rt.allow())) return text("That’s a lot of questions at once. Please try again in a minute.\n", 429, { "Retry-After": "60" });

      let soFar: Awaited<ReturnType<typeof conversationSoFar>> = [];
      if (go.conversation && rt.db) soFar = await conversationSoFar(rt.db, go.conversation).catch((err) => (console.error("Agent desk: couldn't read the conversation", String(err)), []));
      const { content, hits, answer, exact } = await find(question, soFar[0]?.question);
      const conversation = go.conversation ?? newConversation();

      if (rt.db && req.method === "GET") {
        const visitor = identify(req.headers.get("user-agent"));
        const row: NewRow = {
          asked_at: Date.now(),
          conversation,
          turn: (soFar[0]?.turn ?? 0) + 1,
          question: exact?.question ?? question,
          question_key: questionKey(exact?.question ?? question),
          ready_made: exact ? 1 : 0,
          visitor: visitor.name,
          kind: visitor.kind,
          result: answer.result,
          fact_id: answer.main?.fact.id ?? null,
          fact_question: answer.main?.fact.question ?? null,
          coverage: answer.main ? Math.round(answer.main.coverage * 100) / 100 : null,
        };
        // The log is for us; an answer never waits for it or fails because of it.
        const saved = saveQuestion(rt.db, row).catch((err) => console.error("Agent desk: couldn't save the question", String(err)));
        if (rt.waitUntil) rt.waitUntil(saved);
        else await saved;
      }
      const asked = new Set(soFar.flatMap((r) => (r.fact_id ? [r.fact_id] : [])));
      return text(answerPage({ config, content, origin }, { question, conversation, hits, answer, asked }), 200, UNLISTED);
    } catch (err) {
      console.error("Agent desk: couldn't answer", String(err));
      return text("We can’t reach our answers at the moment. Please try again in a minute.\n", 503, { "Retry-After": "60" });
    }
  }

  /** The Studio's side: reads the log, tries a question without logging it, and files unanswered ones. */
  async function admin(req: Request, rt: Runtime = {}): Promise<Response> {
    const from = req.headers.get("origin");
    const cors: Record<string, string> =
      from && config.studioOrigins?.includes(from)
        ? { "Access-Control-Allow-Origin": from, "Access-Control-Allow-Headers": "authorization, content-type", "Access-Control-Allow-Methods": "GET, POST", Vary: "Origin" }
        : {};
    const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", ...cors } });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (!rt.adminKey) return json({ error: "no-key-on-server" }, 503);
    const sent = req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "";
    if (!(await sameKey(sent, rt.adminKey))) return json({ error: "wrong-key" }, 401);

    const url = new URL(req.url);
    const now = Date.now();
    try {
      if (req.method === "POST") {
        if (!rt.db) return json({ error: "no-log" }, 503);
        const body = (await req.json().catch(() => ({}))) as { key?: unknown; status?: unknown };
        if (typeof body.key !== "string" || !body.key) return json({ error: "bad-request" }, 400);
        if (body.status === "ignored" || body.status === "answered") await review(rt.db, body.key.slice(0, 200), body.status, now);
        else if (body.status === "open") await unreview(rt.db, body.key.slice(0, 200));
        else return json({ error: "bad-request" }, 400);
        return json({ ok: true });
      }
      const view = url.searchParams.get("view");
      if (view === "answers") {
        const { content } = await load();
        return json({ facts: content.facts, held: content.held });
      }
      if (view === "try") {
        const question = cleanQuestion(url.searchParams.get("q") ?? "");
        const { answer } = await find(question, url.searchParams.get("after") ?? undefined);
        return json({ question, result: answer.result, passages: [answer.main, ...answer.also].filter(Boolean) });
      }
      if (view === "log") {
        if (!rt.db) return json({ error: "no-log" }, 503);
        const days = Math.min(Math.max(Number(url.searchParams.get("days")) || 30, 1), keepDays);
        const crawlers = url.searchParams.get("crawlers") === "1";
        const since = now - days * 86_400_000;
        await deleteOlderThan(rt.db, keepDays, now);
        const [totals, missing, questions, threads] = await Promise.all([
          summary(rt.db, since, crawlers),
          unanswered(rt.db, since, crawlers),
          latest(rt.db, since, crawlers),
          conversations(rt.db, since, crawlers),
        ]);
        return json({ ...totals, unanswered: missing, questions, conversations: threads });
      }
      return json({ error: "bad-request" }, 400);
    } catch (err) {
      console.error("Agent desk admin", String(err));
      return json({ error: /no such table/i.test(String(err)) ? "no-table" : "failed" }, 500);
    }
  }

  return { handle, admin, load, find };
}
