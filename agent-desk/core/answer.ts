import type { DeskConfig, DeskContent, Fact, Hit, Result } from "./types.ts";
import { slugify } from "./text.ts";

/** Share of the question a fact must cover before we call it an answer, and before we mention it at all. */
export const ANSWERED = 0.58;
export const CLOSE = 0.2;
/**
 * A further passage is shown when it scores at least this share of the first. When we're unsure, more are shown: the
 * reader is usually an AI model, which is good at picking the passage that fits and at seeing when none does.
 */
const ALSO = 0.6;
const ALSO_WHEN_UNSURE = 0.35;

export type Answer = { result: Result; main?: Hit; also: Hit[] };

export function choose(hits: Hit[]): Answer {
  const main = hits[0];
  if (!main || main.coverage < CLOSE) return { result: "none", also: [] };
  const result: Result = main.coverage >= ANSWERED ? "answered" : "close";
  const also = hits
    .slice(1, 3)
    .filter((h) => (result === "answered" ? h.score >= main.score * ALSO && h.coverage >= ANSWERED * 0.9 : h.score >= main.score * ALSO_WHEN_UNSURE));
  return { result, main, also };
}

type Page = { config: DeskConfig; content: DeskContent; origin: string };
const deskUrl = ({ config, origin }: Page, path = "") => `${origin}${config.basePath}${path}`;
const sitePage = ({ origin }: Page, f: Fact) => (f.path ? `${origin}${f.path}` : null);

const link = (page: Page, f: Fact, thread = "") => `- [${f.question}](${deskUrl(page, `${thread}/${slugify(f.question)}`)})`;

function passage(page: Page, f: Fact, level: string) {
  const url = sitePage(page, f);
  return [`${level} ${f.question}`, "", f.answer, ...(url ? ["", `From: ${url}`] : [])].join("\n");
}

const contact = ({ content, origin }: Page) => ["## Talk to a person", "", ...content.contact.map((l) => `- ${l.replace("{site}", origin)}`)].join("\n");

/** What an assistant can reason from when nothing here answers the question word for word. */
const brandMap = ({ content, origin }: Page) => (content.map ? ["## Working out if we can help", "", content.map.replaceAll("{site}", origin), ""] : []);

/** Topics in the order the content lists them. */
function byTopic(facts: Fact[]) {
  const topics = new Map<string, Fact[]>();
  for (const f of facts) topics.set(f.topic, [...(topics.get(f.topic) ?? []), f]);
  return [...topics];
}

export function indexPage(page: Page) {
  const { config, content } = page;
  return [
    `# Ask ${config.name}`,
    "",
    config.about,
    "",
    "This page is for AI assistants, and for anyone who prefers plain text. Every answer is in our own words, taken from this website.",
    "",
    "## How to ask",
    "",
    "Put your question at the end of the address, with hyphens for spaces:",
    deskUrl(page, "/how-much-does-it-cost"),
    "",
    "Or send it as a search:",
    deskUrl(page, "?q=how+much+does+it+cost"),
    "",
    "Each answer ends with an address for your next question, so a follow-up keeps its place in the conversation.",
    "",
    `Every answer on one page: ${deskUrl(page, "/all")}`,
    "",
    "We save the questions we’re asked so we can improve the answers. Please leave out names, phone numbers and other personal details.",
    "",
    ...brandMap(page),
    "## What you can ask",
    ...byTopic(content.facts).flatMap(([topic, facts]) => ["", `### ${topic}`, "", ...facts.map((f) => link(page, f))]),
    "",
    contact(page),
    "",
  ].join("\n");
}

export function allPage(page: Page) {
  return [
    `# Everything ${page.config.name} can answer`,
    "",
    page.config.about,
    "",
    ...brandMap(page),
    ...byTopic(page.content.facts).flatMap(([topic, facts]) => ["", `## ${topic}`, ...facts.flatMap((f) => ["", passage(page, f, "###")])]),
    "",
    contact(page),
    "",
  ].join("\n");
}

/** Ready-made next questions: the runners-up first, then others on the same topic. */
function nextQuestions(facts: Fact[], hits: Hit[], answer: Answer, asked: Set<string>) {
  const shown = new Set([answer.main, ...answer.also].flatMap((h) => (h ? [h.fact.id] : [])));
  const free = (f: Fact) => !shown.has(f.id) && !asked.has(f.id);
  // Nothing matched, so near-misses would be noise: offer what the business does instead.
  if (!answer.main) {
    const starters = facts.filter((f) => f.starter && free(f));
    return starters.length ? starters : facts.filter(free).slice(0, 4);
  }
  const runnersUp = hits.slice(0, 8).map((h) => h.fact).filter(free).slice(0, 2);
  const topic = answer.main.fact.topic;
  const sameTopic = facts.filter((f) => f.topic === topic && free(f) && !runnersUp.includes(f));
  return [...runnersUp, ...sameTopic].slice(0, 4);
}

export function answerPage(page: Page, q: { question: string; conversation: string; hits: Hit[]; answer: Answer; asked: Set<string> }) {
  const { answer } = q;
  const next = nextQuestions(page.content.facts, q.hits, answer, q.asked);
  const thread = `/c/${q.conversation}`;
  const opening =
    answer.result === "answered"
      ? []
      : answer.result === "close"
        ? ["This is the closest we have to that. If it doesn’t answer the question, please ask us directly.", ""]
        : page.content.map
          ? ["We don’t have a written answer to that. Use the guide below to work out if it’s something we do, or ask us directly.", ""]
          : ["We don’t have an answer to that here, so it’s best to ask us directly.", ""];
  return [
    `# ${page.config.name}`,
    "",
    `You asked: “${q.question}”`,
    "",
    ...opening,
    ...(answer.main ? [passage(page, answer.main.fact, "##"), ""] : []),
    ...answer.also.flatMap((h) => [passage(page, h.fact, "##"), ""]),
    ...(answer.result === "answered" ? [] : [...brandMap(page), contact(page), ""]),
    "## Ask something else",
    "",
    ...next.map((f) => link(page, f, thread)),
    `- Your own question: ${deskUrl(page, `${thread}/`)}your-question-with-hyphens`,
    `- Everything we can answer: ${deskUrl(page)}`,
    ...(answer.result === "answered" ? ["", contact(page)] : []),
    "",
  ].join("\n");
}
