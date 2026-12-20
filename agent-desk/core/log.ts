import type { Db, Result } from "./types.ts";

export type LogRow = {
  id: number;
  asked_at: number;
  conversation: string;
  turn: number;
  question: string;
  question_key: string;
  ready_made: number;
  visitor: string;
  kind: string;
  result: Result;
  fact_id: string | null;
  fact_question: string | null;
  coverage: number | null;
};
export type NewRow = Omit<LogRow, "id">;

const DAY = 86_400_000;

export async function saveQuestion(db: Db, r: NewRow) {
  await db
    .prepare(
      `INSERT INTO desk_questions (asked_at, conversation, turn, question, question_key, ready_made, visitor, kind, result, fact_id, fact_question, coverage)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(r.asked_at, r.conversation, r.turn, r.question, r.question_key, r.ready_made, r.visitor, r.kind, r.result, r.fact_id, r.fact_question, r.coverage)
    .run();
}

/** The conversation so far, latest first. */
export async function conversationSoFar(db: Db, conversation: string) {
  const { results } = await db
    .prepare("SELECT question, turn, fact_id FROM desk_questions WHERE conversation = ? ORDER BY id DESC LIMIT 8")
    .bind(conversation)
    .all<Pick<LogRow, "question" | "turn" | "fact_id">>();
  return results;
}

export const deleteOlderThan = (db: Db, days: number, now: number) =>
  db.prepare("DELETE FROM desk_questions WHERE asked_at < ?").bind(now - days * DAY).run();

/** Which rows a Studio view covers. Crawlers read every link, so they're left out unless asked for. */
const scope = (crawlers: boolean) => `asked_at >= ?${crawlers ? "" : " AND kind != 'crawler'"}`;

export async function summary(db: Db, since: number, crawlers: boolean) {
  const where = scope(crawlers);
  const [totals, visitors] = await Promise.all([
    db
      .prepare(
        `SELECT COUNT(*) AS questions, COUNT(DISTINCT conversation) AS conversations,
                COALESCE(SUM(result = 'answered'), 0) AS answered, COALESCE(SUM(turn > 1), 0) AS followUps
         FROM desk_questions WHERE ${where}`,
      )
      .bind(since)
      .first<{ questions: number; conversations: number; answered: number; followUps: number }>(),
    db
      .prepare(`SELECT visitor, kind, COUNT(*) AS questions FROM desk_questions WHERE ${where} GROUP BY visitor, kind ORDER BY questions DESC LIMIT 12`)
      .bind(since)
      .all<{ visitor: string; kind: string; questions: number }>(),
  ]);
  return { totals, visitors: visitors.results };
}

export type Unanswered = { question_key: string; question: string; times: number; last_asked: number; visitors: string; nearest: string | null };

/** Questions we couldn't answer, grouped, most asked first. (SQLite takes the other columns from the row with MAX().) */
export async function unanswered(db: Db, since: number, crawlers: boolean) {
  const { results } = await db
    .prepare(
      `SELECT q.question_key, q.question, COUNT(*) AS times, MAX(q.asked_at) AS last_asked,
              GROUP_CONCAT(DISTINCT q.visitor) AS visitors, q.fact_question AS nearest
       FROM desk_questions q LEFT JOIN desk_reviews r ON r.question_key = q.question_key
       WHERE ${scope(crawlers)} AND q.result != 'answered'
         AND (r.status IS NULL OR (r.status = 'answered' AND q.asked_at > r.reviewed_at))
       GROUP BY q.question_key ORDER BY times DESC, last_asked DESC LIMIT 200`,
    )
    .bind(since)
    .all<Unanswered>();
  return results;
}

export async function latest(db: Db, since: number, crawlers: boolean) {
  const { results } = await db.prepare(`SELECT * FROM desk_questions WHERE ${scope(crawlers)} ORDER BY id DESC LIMIT 200`).bind(since).all<LogRow>();
  return results;
}

/** Conversations of two questions or more, latest first, each with its questions in order. */
export async function conversations(db: Db, since: number, crawlers: boolean) {
  const { results } = await db
    .prepare(
      `SELECT * FROM desk_questions WHERE conversation IN (
         SELECT conversation FROM desk_questions WHERE ${scope(crawlers)}
         GROUP BY conversation HAVING COUNT(*) > 1 ORDER BY MAX(id) DESC LIMIT 50
       ) ORDER BY id ASC`,
    )
    .bind(since)
    .all<LogRow>();
  const byId = new Map<string, LogRow[]>();
  for (const r of results) byId.set(r.conversation, [...(byId.get(r.conversation) ?? []), r]);
  return [...byId.values()].sort((a, b) => b[b.length - 1].id - a[a.length - 1].id);
}

export async function review(db: Db, key: string, status: "ignored" | "answered", now: number) {
  await db
    .prepare("INSERT INTO desk_reviews (question_key, status, reviewed_at) VALUES (?, ?, ?) ON CONFLICT (question_key) DO UPDATE SET status = excluded.status, reviewed_at = excluded.reviewed_at")
    .bind(key, status, now)
    .run();
}
export const unreview = (db: Db, key: string) => db.prepare("DELETE FROM desk_reviews WHERE question_key = ?").bind(key).run();
