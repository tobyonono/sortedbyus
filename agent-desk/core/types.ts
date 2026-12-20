/** One answer the desk can give. Built from a site's own content, or from a "Desk answer" document. */
export type Fact = {
  id: string;
  /** The question this answers, or a plain title ("Car papers"). */
  question: string;
  answer: string;
  /** Other ways people ask it. Searched, never shown. */
  alts?: string[];
  /** Group heading on the desk ("Costs and payment", "Travel & Holidays"). */
  topic: string;
  /** Page on the site that says this, as a path ("/how-it-works"). */
  path?: string;
  /** Extra words to search on, never shown. */
  keywords?: string;
  /**
   * Offered when nothing matches. Mark one for each thing the business does: an assistant that knows a word the desk
   * doesn't can then pick the right one.
   */
  starter?: boolean;
  /** Multiplies its search score. 1 unless set. */
  boost?: number;
  /** Where it is edited. */
  docId: string;
  docType: string;
  /** When someone last confirmed it's still true (YYYY-MM-DD). */
  checkedOn?: string;
  updatedAt?: string;
};

/** A passage the desk won't say, and why. Listed in the Studio so someone can fix it. */
export type Held = Fact & { reason: string };

export type DeskContent = {
  facts: Fact[];
  held: Held[];
  /**
   * The brand map: what the business does, where, for whom and its limits, for an AI model to reason from when no
   * passage answers the question. Markdown without a heading. {site} becomes the site's address.
   */
  map?: string;
  /** Lines telling the reader how to reach a person. {site} becomes the site's address. */
  contact: string[];
};

export type Hit = {
  fact: Fact;
  score: number;
  /** How much of the question the fact covers, 0 to 1. */
  coverage: number;
};

/** The search layer. Swap in embeddings or another engine by passing your own `createSearch`. */
export type Search = { find: (question: string, previous?: string) => Hit[] | Promise<Hit[]> };
export type CreateSearch = (facts: Fact[]) => Search;

/** answered: we have it. close: nearest thing, labelled as such. none: nothing relevant. */
export type Result = "answered" | "close" | "none";

export type DeskConfig = {
  /** Brand name, as written in copy. */
  name: string;
  /** Where the desk lives on the site. */
  basePath: string;
  /** One or two sentences on what the business does. */
  about: string;
  /** Reads the content. Cached for `cacheSeconds`. */
  load: () => Promise<DeskContent>;
  createSearch?: CreateSearch;
  cacheSeconds?: number;
  /** Questions older than this are deleted. */
  keepDays?: number;
  /** Studios on another origin that may read the log. A Studio on the same site needs nothing here. */
  studioOrigins?: string[];
};

/** The parts of Cloudflare D1 the log uses. */
export type Statement = {
  bind: (...values: unknown[]) => Statement;
  run: () => Promise<unknown>;
  all: <T>() => Promise<{ results: T[] }>;
  first: <T>() => Promise<T | null>;
};
export type Db = { prepare: (sql: string) => Statement };

export type Runtime = {
  db?: Db;
  /** Returns false when this caller has asked too often. */
  allow?: () => Promise<boolean>;
  /** Keeps the worker alive for logging after the answer is sent. */
  waitUntil?: (p: Promise<unknown>) => void;
  /** Key the Studio sends to read the log. */
  adminKey?: string;
};
