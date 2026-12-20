/** Who asked, going by the name the visitor gives itself (its user agent). Anyone can give a false one. */

export type Visitor = { name: string; kind: "assistant" | "crawler" | "tool" | "browser" | "unknown" };

/** Fetching a page because a person asked it something. */
const ASSISTANTS: [RegExp, string][] = [
  [/ChatGPT-User|ChatGPT Agent/i, "ChatGPT"],
  [/claude-code/i, "Claude Code"],
  [/Claude-User/i, "Claude"],
  [/Perplexity-User/i, "Perplexity"],
  [/MistralAI-User/i, "Mistral"],
  [/Gemini-Deep-Research|Google-NotebookLM|Google-Agent/i, "Gemini"],
  [/DuckAssistBot/i, "DuckDuckGo"],
  [/Meta-ExternalFetcher/i, "Meta AI"],
  [/Manus-User/i, "Manus"],
];
/** Reading pages for an index or for training, with nobody waiting. */
const CRAWLERS: [RegExp, string][] = [
  [/OAI-SearchBot/i, "ChatGPT search crawler"],
  [/GPTBot/i, "OpenAI crawler"],
  [/Claude-SearchBot/i, "Claude search crawler"],
  [/ClaudeBot|anthropic-ai/i, "Anthropic crawler"],
  [/PerplexityBot/i, "Perplexity crawler"],
  [/Googlebot|GoogleOther/i, "Google crawler"],
  [/bingbot/i, "Bing crawler"],
  [/Applebot/i, "Apple crawler"],
  [/Amazonbot/i, "Amazon crawler"],
  [/meta-externalagent|facebookexternalhit/i, "Meta crawler"],
  [/Bytespider/i, "ByteDance crawler"],
  [/CCBot/i, "Common Crawl"],
];

export function identify(userAgent: string | null): Visitor {
  const ua = userAgent ?? "";
  if (!ua) return { name: "No name given", kind: "unknown" };
  for (const [re, name] of ASSISTANTS) if (re.test(ua)) return { name, kind: "assistant" };
  for (const [re, name] of CRAWLERS) if (re.test(ua)) return { name, kind: "crawler" };
  if (/bot\b|crawl|spider|slurp/i.test(ua)) return { name: "Other crawler", kind: "crawler" };
  if (/^(curl|wget|python|node|undici|axios|go-http|okhttp|got|java|ruby|postman)/i.test(ua)) return { name: "Script or tool", kind: "tool" };
  if (/^Mozilla\//.test(ua)) return { name: "Browser", kind: "browser" };
  return { name: "Unknown", kind: "unknown" };
}
