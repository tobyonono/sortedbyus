import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, test } from "node:test";
import { createDesk } from "../core/desk.ts";
import { collect } from "../core/content.ts";
import { cleanQuestion, questionFromPath, questionKey, stem } from "../core/text.ts";
import { identify } from "../core/visitor.ts";
import type { Db, DeskContent, Fact, Statement } from "../core/types.ts";

/** D1's interface over Node's SQLite, so the real SQL and the real migration are what's tested. */
function testDb() {
  const sqlite = new DatabaseSync(":memory:");
  sqlite.exec(readFileSync(new URL("../migrations/0001_desk_log.sql", import.meta.url), "utf8"));
  const prepare = (sql: string): Statement => {
    let values: never[] = [];
    const s: Statement = {
      bind: (...v) => ((values = v as never[]), s),
      run: async () => sqlite.prepare(sql).run(...values),
      all: async <T>() => ({ results: sqlite.prepare(sql).all(...values) as T[] }),
      first: async <T>() => (sqlite.prepare(sql).get(...values) as T) ?? null,
    };
    return s;
  };
  return { prepare, rows: () => sqlite.prepare("SELECT * FROM desk_questions ORDER BY id").all() as Record<string, unknown>[], sqlite };
}

const fact = (id: string, question: string, answer: string, topic = "General"): Fact => ({ id, question, answer, topic, docId: id, docType: "deskFact", path: `/${id}` });
const content: DeskContent = (() => {
  const { add, done } = collect();
  add(fact("price", "How much does it cost?", "Each job gets its own quote."));
  add(fact("areas", "Where do you work?", "Leeds and York."));
  add(fact("dogs", "Do you groom dogs?", "Yes, at your home."));
  add(fact("refunds", "Can I get a refund?", "Within [number] days."));
  return done(["Email: hello@example.com", "Form: {site}/contact"]);
})();
const make = (over = {}) => createDesk({ name: "Acme", basePath: "/ask", about: "Acme grooms.", load: async () => content, ...over });
const get = (path: string, headers: Record<string, string> = {}) => new Request(`https://acme.test${path}`, { headers: { "user-agent": "Mozilla/5.0 ChatGPT-User/1.0", ...headers } });

let db: ReturnType<typeof testDb>;
beforeEach(() => (db = testDb()));

test("answers in the site's own words and logs who asked", async () => {
  const res = await make().handle(get("/ask/do-you-groom-dogs"), { db });
  const body = await res.text();
  assert.equal(res.status, 200);
  assert.match(res.headers.get("cache-control")!, /no-store/);
  assert.match(body, /Yes, at your home\./);
  assert.match(body, /From: https:\/\/acme\.test\/dogs/);
  const [row] = db.rows();
  assert.equal(row.visitor, "ChatGPT");
  assert.equal(row.result, "answered");
  assert.equal(row.ready_made, 1);
});

test("says so when it doesn't know, gives contact details and logs the gap", async () => {
  const body = await (await make().handle(get("/ask?q=do+you+sell+kayaks"), { db })).text();
  assert.match(body, /We don’t have an answer to that here/);
  assert.match(body, /https:\/\/acme\.test\/contact/);
  assert.equal(db.rows()[0].result, "none");
});

test("gives an assistant the brand map to reason from, only when there's no direct answer", async () => {
  const desk = make({ load: async () => ({ ...content, map: "We groom any pet. Form: {site}/contact" }) });
  const read = async (path: string) => (await desk.handle(get(path), { db })).text();
  assert.match(await read("/ask/can-you-wash-a-llama"), /Working out if we can help[\s\S]*We groom any pet\. Form: https:\/\/acme\.test\/contact/);
  assert.doesNotMatch(await read("/ask/do-you-groom-dogs"), /We groom any pet/);
  assert.match(await read("/ask"), /We groom any pet/);
});

test("an unfinished brand map is left out whole", () => {
  assert.equal(collect().done([], "We cover [areas].").map, undefined);
});

test("holds back text with a [placeholder], everywhere it could appear", async () => {
  assert.deepEqual(content.held.map((f) => f.id), ["refunds"]);
  for (const path of ["/ask", "/ask/all", "/ask/can-i-get-a-refund"]) assert.doesNotMatch(await (await make().handle(get(path), { db })).text(), /\[number\]/);
});

test("a follow-up joins its conversation and keeps the subject", async () => {
  const desk = make();
  const first = await (await desk.handle(get("/ask/do-you-groom-dogs"), { db })).text();
  const next = /\/ask\/c\/([a-z0-9]{10})\//.exec(first)!;
  const second = await (await desk.handle(get(`/ask/c/${next[1]}/and-how-much`), { db })).text();
  assert.match(second, new RegExp(`/ask/c/${next[1]}/`));
  const rows = db.rows();
  assert.deepEqual(rows.map((r) => r.turn), [1, 2]);
  assert.equal(rows[0].conversation, rows[1].conversation);
});

test("every ready-made link on the index leads to its own answer", async () => {
  const desk = make();
  const index = await (await desk.handle(get("/ask"), { db })).text();
  for (const f of content.facts) {
    const url = index.split("\n").find((l) => l.startsWith(`- [${f.question}]`))!.match(/\((.+)\)$/)![1];
    assert.match(await (await desk.handle(get(new URL(url).pathname), { db })).text(), new RegExp(f.answer.slice(0, 12)));
  }
});

test("only the front page may be listed by search engines", async () => {
  const robots = async (path: string) => (await make().handle(get(path), { db })).headers.get("x-robots-tag");
  assert.equal(await robots("/ask"), null);
  for (const path of ["/ask/all", "/ask/do-you-groom-dogs", "/ask?q=dogs", "/ask/c/abcdefghij"]) assert.equal(await robots(path), "noindex", path);
});

test("strips links, markup and personal details from questions", async () => {
  assert.equal(cleanQuestion("email me@example.com or +234 803 123 4567"), "email [email removed] or [number removed]");
  assert.equal(cleanQuestion("<b>hi</b> [click](https://evil.test/x) `now`"), "b hi /b click ( now");
  assert.equal(cleanQuestion("a\u0000b\u202Ec\nd"), "a b c d");
  assert.equal(cleanQuestion("x".repeat(5000)).length, 300);
  await make().handle(get("/ask?q=call+me+on+08031234567+about+dogs"), { db });
  assert.doesNotMatch(String(db.rows()[0].question), /0803/);
});

test("reads questions from addresses, including badly encoded ones", async () => {
  assert.equal(questionFromPath("how-much-is-it"), "how much is it");
  assert.equal(questionFromPath("how%20much%20is%20a%20check-up"), "how much is a check-up");
  assert.equal(questionFromPath("100%-sure"), "100% sure");
  for (const path of ["/ask/%E0%A4%A", "/ask/c/nope/question", "/ask/---", "/ask/?q=%00"]) assert.ok([200, 404].includes((await make().handle(get(path), { db })).status), path);
});

test("a broken log or a full rate limit never breaks an answer", async () => {
  const broken: Db = { prepare: () => ({ bind: () => { throw new Error("down"); } }) as unknown as Statement };
  const error = console.error;
  console.error = () => undefined;
  try {
    assert.equal((await make().handle(get("/ask/do-you-groom-dogs"), { db: broken })).status, 200);
    assert.equal((await make().handle(get("/ask/c/abcdefghij/do-you-groom-dogs"), { db: broken })).status, 200);
    assert.equal((await make().handle(get("/ask/do-you-groom-dogs"))).status, 200);
  } finally {
    console.error = error;
  }
  assert.equal((await make().handle(get("/ask/do-you-groom-dogs"), { db, allow: async () => false })).status, 429);
});

test("keeps the last content when the store goes down, and says so plainly when there's none", async () => {
  let up = true;
  const desk = make({ cacheSeconds: 0, load: async () => { if (!up) throw new Error("down"); return content; } });
  const error = console.error;
  console.error = () => undefined;
  try {
    await desk.handle(get("/ask"));
    up = false;
    await new Promise((r) => setTimeout(r, 2));
    assert.equal((await desk.handle(get("/ask/do-you-groom-dogs"))).status, 200);
    assert.equal((await make({ load: async () => { throw new Error("down"); } }).handle(get("/ask"))).status, 503);
  } finally {
    console.error = error;
  }
});

test("the log is closed without the right key", async () => {
  const desk = make();
  const ask = (key?: string) => desk.admin(new Request("https://acme.test/api/desk?view=log", { headers: key ? { authorization: `Bearer ${key}` } : {} }), { db, adminKey: "right" });
  assert.equal((await ask()).status, 401);
  assert.equal((await ask("wrong")).status, 401);
  assert.equal((await ask("right")).status, 200);
  assert.equal((await desk.admin(new Request("https://acme.test/api/desk?view=log"), { db })).status, 503);
});

test("the Studio sees gaps grouped, can ignore them, and sees them again if an answer didn't help", async () => {
  const desk = make();
  const rt = { db, adminKey: "k" };
  const call = (path: string, body?: unknown) => desk.admin(new Request(`https://acme.test/api/desk${path}`, { method: body ? "POST" : "GET", headers: { authorization: "Bearer k" }, body: body ? JSON.stringify(body) : undefined }), rt);
  const gaps = async () => ((await (await call("?view=log&days=30")).json()) as { unanswered: { question_key: string; times: number }[] }).unanswered;
  await desk.handle(get("/ask/do-you-sell-kayaks"), rt);
  await desk.handle(get("/ask/do-you-sell-a-kayak"), rt);
  await desk.handle(get("/ask/can-you-fix-boilers", { "user-agent": "GPTBot/1.2" }), rt);
  let list = await gaps();
  assert.deepEqual(list.map((g) => g.times), [2], "repeats grouped, crawlers left out");
  await call("", { key: list[0].question_key, status: "answered" });
  assert.equal((await gaps()).length, 0);
  await new Promise((r) => setTimeout(r, 3));
  await desk.handle(get("/ask/do-you-sell-kayaks"), rt);
  list = await gaps();
  assert.equal(list.length, 1, "missed again after being answered");
  await call("", { key: list[0].question_key, status: "ignored" });
  await desk.handle(get("/ask/do-you-sell-kayaks"), rt);
  assert.equal((await gaps()).length, 0, "ignored stays hidden");
  assert.equal((await call("", { key: "x", status: "nonsense" })).status, 400);
});

test("old questions are deleted when the tab opens", async () => {
  const desk = make({ keepDays: 180 });
  await desk.handle(get("/ask/do-you-groom-dogs"), { db });
  db.sqlite.prepare("UPDATE desk_questions SET asked_at = ?").run(Date.now() - 181 * 86_400_000);
  await desk.admin(new Request("https://acme.test/api/desk?view=log", { headers: { authorization: "Bearer k" } }), { db, adminKey: "k" });
  assert.equal(db.rows().length, 0);
});

test("names visitors, with Claude Code apart from Claude", () => {
  assert.deepEqual(identify("Claude-User (claude-code/2.1; +https://support.anthropic.com/)"), { name: "Claude Code", kind: "assistant" });
  assert.equal(identify("Mozilla/5.0 (compatible; GPTBot/1.2)").kind, "crawler");
  assert.equal(identify("Mozilla/5.0 (Macintosh) Safari/605").kind, "browser");
  assert.equal(identify("curl/8").kind, "tool");
  assert.equal(identify(null).kind, "unknown");
});

test("word endings and filler don't split the same question", () => {
  assert.equal(stem("deliveries"), stem("delivery"));
  assert.equal(stem("arranged"), stem("arranging"));
  assert.equal(questionKey("Do you sell kayaks?"), questionKey("do you sell a kayak"));
});
