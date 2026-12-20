import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { deskApi, DeskError, type Answers, type DeskApi, type Log, type Tried } from "./api";

type Props = {
  apiUrl: string;
  /** undefined while it's being read, null when none is saved. */
  accessKey: string | null | undefined;
  onSaveKey: (key: string) => Promise<void>;
  onAnswer: (question: string) => Promise<void>;
  onOpen: (id: string, type: string) => void;
};

const PROBLEMS: Record<string, string> = {
  "no-key-on-server": "The website has no AGENT_DESK_KEY yet. Add it to the site’s secrets, then reload.",
  "wrong-key": "That key doesn’t match the one on the website.",
  "no-log": "The question log isn’t connected. Add the desk’s database to the site’s settings.",
  "no-table": "The question log hasn’t been set up. Run the desk’s database migration.",
  offline: "We couldn’t reach the website. Check your connection and reload.",
  failed: "The website couldn’t read the question log. The site’s own logs will say why.",
};
const problem = (err: unknown) => PROBLEMS[err instanceof DeskError ? err.code : "failed"] ?? PROBLEMS.failed;

const RESULT = { answered: "Answered", close: "Nearest given", none: "No answer" } as const;
const when = (ms: number) => new Date(ms).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const day = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export function Desk({ apiUrl, accessKey, onSaveKey, onAnswer, onOpen }: Props) {
  if (accessKey === undefined) return <Shell note="Loading…" />;
  if (accessKey === null) return <Setup onSaveKey={onSaveKey} />;
  return <Loaded key={accessKey} api={deskApi(apiUrl, accessKey)} onSaveKey={onSaveKey} onAnswer={onAnswer} onOpen={onOpen} />;
}

function Shell({ children, controls, note }: { children?: ReactNode; controls?: ReactNode; note?: string }) {
  return (
    <div className="desk">
      <header className="desk-head">
        <h1>Agent desk</h1>
        {controls}
      </header>
      {note && <p className="desk-note">{note}</p>}
      {children}
    </div>
  );
}

function Setup({ onSaveKey, why }: { onSaveKey: Props["onSaveKey"]; why?: string }) {
  const [value, setValue] = useState("");
  const [failed, setFailed] = useState(false);
  const save = async (e: FormEvent) => {
    e.preventDefault();
    setFailed(false);
    await onSaveKey(value.trim()).catch(() => setFailed(true));
  };
  return (
    <Shell note={why}>
      <form className="desk-setup" onSubmit={save}>
        <label htmlFor="desk-key">Desk key</label>
        <p>Paste the AGENT_DESK_KEY from the website’s secrets. It’s saved for everyone who can sign in to this Studio.</p>
        <div className="desk-row">
          <input id="desk-key" type="password" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} />
          <button type="submit" disabled={value.trim().length < 16}>
            Save key
          </button>
        </div>
        {failed && <p role="alert">The key wasn’t saved. You may not have permission to edit this project.</p>}
      </form>
    </Shell>
  );
}

const TABS = ["To answer", "Questions", "Conversations", "Answers", "Try it"] as const;
type TabName = (typeof TABS)[number];

function Loaded({ api, onSaveKey, onAnswer, onOpen }: { api: DeskApi } & Pick<Props, "onSaveKey" | "onAnswer" | "onOpen">) {
  const [days, setDays] = useState(30);
  const [crawlers, setCrawlers] = useState(false);
  const [tab, setTab] = useState<TabName>("To answer");
  const [log, setLog] = useState<Log | null>(null);
  const [answers, setAnswers] = useState<Answers | null>(null);
  const [error, setError] = useState<unknown>(null);

  // Every state change waits for a reply, so the last figures stay up while new ones load.
  const refresh = useCallback(() => {
    let gone = false;
    api.log(days, crawlers).then(
      (l) => !gone && (setLog(l), setError(null)),
      (e) => !gone && setError(e),
    );
    return () => {
      gone = true;
    };
    // `api` is rebuilt each render from the same key; days and crawlers are what change the request
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days, crawlers]);
  useEffect(() => refresh(), [refresh]);
  useEffect(() => {
    api.answers().then(setAnswers, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error instanceof DeskError && error.code === "wrong-key") return <Setup onSaveKey={onSaveKey} why={problem(error)} />;

  const count: Partial<Record<TabName, number>> = { "To answer": log?.unanswered.length, Answers: answers?.held.length };
  return (
    <Shell
      note={error ? problem(error) : log ? undefined : "Loading…"}
      controls={
        <div className="desk-row">
          <label className="desk-check">
            <input type="checkbox" checked={crawlers} onChange={(e) => setCrawlers(e.target.checked)} />
            Include crawlers
          </label>
          <select aria-label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={180}>Last 180 days</option>
          </select>
        </div>
      }
    >
      {log?.totals && <Totals log={log} />}
      <div className="desk-tabs" role="tablist" aria-label="Agent desk">
        {TABS.map((t) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>
            {t}
            {count[t] ? <span className="desk-count">{count[t]}</span> : null}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={tab}>
        {tab === "To answer" && log && (
          <ToAnswer
            log={log}
            onAnswer={async (q, key) => {
              await onAnswer(q);
              await api.review(key, "answered").catch(() => undefined);
            }}
            onIgnore={(key) =>
              api.review(key, "ignored").then(
                () => setLog({ ...log, unanswered: log.unanswered.filter((u) => u.question_key !== key) }),
                (e) => setError(e),
              )
            }
          />
        )}
        {tab === "Questions" && log && <Questions log={log} />}
        {tab === "Conversations" && log && <Conversations log={log} />}
        {tab === "Answers" && <AnswerList answers={answers} onOpen={onOpen} />}
        {tab === "Try it" && <TryIt api={api} />}
      </div>
    </Shell>
  );
}

function Totals({ log }: { log: Log }) {
  const t = log.totals!;
  const share = t.questions ? `${Math.round((t.answered / t.questions) * 100)}%` : "–";
  return (
    <section className="desk-totals" aria-label="Totals">
      <dl>
        <div>
          <dt>Questions</dt>
          <dd>{t.questions}</dd>
        </div>
        <div>
          <dt>Answered</dt>
          <dd>{share}</dd>
        </div>
        <div>
          <dt>Conversations</dt>
          <dd>{t.conversations}</dd>
        </div>
        <div>
          <dt>Follow-ups</dt>
          <dd>{t.followUps}</dd>
        </div>
      </dl>
      {log.visitors.length > 0 && (
        <p className="desk-visitors">
          <span>Asked by</span>
          {log.visitors.map((v) => (
            <span key={`${v.visitor}-${v.kind}`} className="desk-tag">
              {v.visitor} <b>{v.questions}</b>
            </span>
          ))}
        </p>
      )}
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="desk-empty">{children}</p>;

function ToAnswer({ log, onAnswer, onIgnore }: { log: Log; onAnswer: (q: string, key: string) => Promise<void>; onIgnore: (key: string) => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  if (!log.unanswered.length) return <Empty>{log.totals?.questions ? "Every question in this period had an answer." : "No questions yet. Ask one at /ask on the website to see it here."}</Empty>;
  return (
    <>
      {failed && <p role="alert">The draft wasn’t created. You may not have permission to edit this project.</p>}
      <ul className="desk-list">
        {log.unanswered.map((u) => (
          <li key={u.question_key}>
            <div>
              <p className="desk-q">{u.question}</p>
              <p className="desk-meta">
                {u.times === 1 ? "Asked once, on" : `Asked ${u.times} times, last on`} {day(u.last_asked)} by {u.visitors.split(",").join(", ")}
                {u.nearest && <>. Nearest answer: {u.nearest}</>}
              </p>
            </div>
            <div className="desk-row">
              <button
                type="button"
                className="desk-main"
                disabled={busy !== null}
                onClick={() => {
                  setBusy(u.question_key);
                  setFailed(false);
                  onAnswer(u.question, u.question_key)
                    .catch(() => setFailed(true))
                    .finally(() => setBusy(null));
                }}
              >
                Write an answer
              </button>
              <button type="button" onClick={() => onIgnore(u.question_key)}>
                Ignore
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

const ResultTag = ({ result }: { result: keyof typeof RESULT }) => <span className={`desk-tag is-${result}`}>{RESULT[result]}</span>;

function Questions({ log }: { log: Log }) {
  if (!log.questions.length) return <Empty>No questions in this period.</Empty>;
  return (
    <div className="desk-scroll">
      <table>
        <thead>
          <tr>
            <th>Question</th>
            <th>Answer given</th>
            <th>Asked by</th>
            <th>When</th>
          </tr>
        </thead>
        <tbody>
          {log.questions.map((q) => (
            <tr key={q.id}>
              <td>
                {q.question}
                {q.ready_made ? <span className="desk-meta"> from one of our links</span> : null}
              </td>
              <td>
                <ResultTag result={q.result} /> {q.result !== "none" && <span className="desk-meta">{q.fact_question}</span>}
              </td>
              <td>{q.visitor}</td>
              <td className="desk-when">{when(q.asked_at)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Conversations({ log }: { log: Log }) {
  if (!log.conversations.length) return <Empty>No follow-up questions in this period.</Empty>;
  return (
    <ul className="desk-list">
      {log.conversations.map((rows) => (
        <li key={rows[0].conversation} className="is-thread">
          <p className="desk-meta">
            {rows[0].visitor}, {when(rows[0].asked_at)}
          </p>
          <ol>
            {rows.map((r) => (
              <li key={r.id}>
                {r.question} <ResultTag result={r.result} />
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ul>
  );
}

const STALE_DAYS = 90;

function AnswerList({ answers, onOpen }: { answers: Answers | null; onOpen: Props["onOpen"] }) {
  // read once when the tab opens, so a re-render doesn't move the line
  const [cutoff] = useState(() => new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString().slice(0, 10));
  const stale = useMemo(() => answers?.facts.filter((f) => f.docType === "deskFact" && (!f.checkedOn || f.checkedOn < cutoff)) ?? [], [answers, cutoff]);
  if (!answers) return <Empty>Loading…</Empty>;
  const group = (title: string, note: string, rows: { id: string; question: string; docId: string; docType: string; detail: string }[]) =>
    rows.length > 0 && (
      <section className="desk-group">
        <h2>
          {title} <span className="desk-count">{rows.length}</span>
        </h2>
        <p className="desk-meta">{note}</p>
        <ul className="desk-list">
          {rows.map((f) => (
            <li key={f.id}>
              <div>
                <p className="desk-q">{f.question}</p>
                <p className="desk-meta">{f.detail}</p>
              </div>
              <button type="button" onClick={() => onOpen(f.docId, f.docType)}>
                Open
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <>
      {group("Held back", "The desk won’t give these until the text is finished.", answers.held.map((f) => ({ ...f, detail: `${f.reason}: ${f.answer}` })))}
      {group("Due a check", `Nobody has checked these for ${STALE_DAYS} days.`, stale.map((f) => ({ ...f, detail: f.checkedOn ? `Last checked ${f.checkedOn}` : "Never checked" })))}
      {group("On the desk", "Read from the website’s published content, and up to date within two minutes.", answers.facts.map((f) => ({ ...f, detail: `${f.topic}: ${f.answer}` })))}
    </>
  );
}

function TryIt({ api }: { api: DeskApi }) {
  const [q, setQ] = useState("");
  const [tried, setTried] = useState<Tried | null>(null);
  const [error, setError] = useState<unknown>(null);
  const ask = (e: FormEvent) => {
    e.preventDefault();
    api.tryOut(q).then(
      (t) => (setTried(t), setError(null)),
      (err) => setError(err),
    );
  };
  return (
    <div className="desk-try">
      <form className="desk-row" onSubmit={ask}>
        <input aria-label="Question" placeholder="Ask it the way a customer would" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="submit" className="desk-main" disabled={!q.trim()}>
          Ask
        </button>
      </form>
      <p className="desk-meta">Questions asked here aren’t logged.</p>
      {error ? <p role="alert">{problem(error)}</p> : null}
      {tried && (
        <div aria-live="polite">
          <p>
            <ResultTag result={tried.result} />
          </p>
          {tried.passages.map((p) => (
            <article key={p.fact.id}>
              <h2>{p.fact.question}</h2>
              <p>{p.fact.answer}</p>
              <p className="desk-meta">
                {p.fact.topic}, covers {Math.round(p.coverage * 100)}% of the question
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
