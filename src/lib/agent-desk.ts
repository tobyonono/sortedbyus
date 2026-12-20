import { createClient } from "@sanity/client";
import { defineQuery } from "groq";
import { createDesk } from "../../agent-desk/core/desk.ts";
import { collect, hasPlaceholder } from "../../agent-desk/core/content.ts";
import { keywordSearch } from "../../agent-desk/core/search.ts";
import type { DeskContent } from "../../agent-desk/core/types.ts";
import { projectId, dataset, apiVersion } from "./sanity/env.ts";
import type { DeskQueryResult } from "./sanity/types.ts";

/**
 * The agent desk at /ask: answers AI assistants (and people) in our own published words, and logs what they asked.
 * The desk itself is in agent-desk/ and knows nothing about this site; this file is what makes it ours.
 */

export const deskQuery = defineQuery(`{
  "desk": *[_type == "deskFact" && live == true] | order(topic asc, question asc){_id, _updatedAt, question, answer, alsoAsked, topic, link, checkedOn},
  "settings": *[_type == "siteSettings" && _id == "siteSettings"][0]{_id, _updatedAt, description, email, hours, whatsappNumber, whatsappDisplay},
  "home": *[_type == "homePage" && _id == "homePage"][0]{_id, _updatedAt, offerHeading, offerIntro, faqs[]{q, a}, audiences[]{label, body}, catchallBody, processSteps[]{title, body}},
  "how": *[_type == "howItWorksPage" && _id == "howItWorksPage"][0]{_id, _updatedAt, costs[]{title, body}, wrong[]{title, body}, faqs[]{q, a}, behindPoints[]{title, body}},
  "about": *[_type == "aboutPage" && _id == "aboutPage"][0]{_id, _updatedAt, "story": pt::text(story), values[]{title, body}, whereHeading, whereList},
  "corporate": *[_type == "corporatePage" && _id == "corporatePage"][0]{_id, _updatedAt, heroIntro, offersIntro, offers[]{title, body, items}, people[]{title, body}, models[]{title, bestFor, body}, faqs[]{q, a}},
  "contact": *[_type == "contactPage" && _id == "contactPage"][0]{_id, _updatedAt, heroIntro},
  "services": *[_type == "service" && defined(slug.current)] | order(order asc){_id, _updatedAt, title, "slug": slug.current, intro, tileSummary, offers[]{title, body}, examples[]{text}, faqs[]{q, a}},
  "legal": *[_type == "legalPage"] | order(_id asc){_id, _updatedAt, title, sections[]{heading, body}}
}`);

/**
 * Our words for the same thing. Kept to terms that mean the same for our clients. Places stay out: "do you ship to
 * Canada?" is a question about Canada, and "from abroad" doesn't answer it.
 */
const SYNONYMS = [
  ["cost", "price", "fee", "charge", "pricing", "expensive", "cheap", "cheaper", "rate", "quote", "markup", "commission"],
  ["pay", "payment", "transfer", "invoice"],
  ["card", "credit", "debit", "paypal", "stripe"],
  ["cancel", "cancellation", "change"],
  ["refund", "return", "replacement"],
  ["wrong", "damaged", "broken", "faulty", "mistake"],
  ["abroad", "overseas", "diaspora", "international", "foreign"],
  ["quick", "fast", "speed", "soon", "turnaround", "urgent", "timeline", "sameday"],
  ["late", "delayed", "delay"],
  ["contact", "reach", "email", "phone", "call", "message", "whatsapp"],
  ["area", "city", "location", "cover", "coverage", "operate", "based"],
  ["company", "corporate", "business", "team", "staff", "employee"],
  ["plumber", "electrician", "handyman", "repair", "fix", "contractor", "artisan", "tradespeople", "tradesman", "workmen"],
  ["cleaner", "cleaning", "clean"],
  ["driver", "chauffeur", "pickup", "transfer"],
  ["nanny", "cook", "chef", "housekeeper", "househelp", "maid"],
  ["parents", "mum", "dad", "mother", "father", "family"],
  ["gift", "present", "hamper"],
  ["medicine", "medication", "drug", "prescription", "pharmacy"],
  ["vetted", "vet", "trust", "trusted", "checked", "verify", "reliable"],
  ["genuine", "authentic", "original", "fake", "counterfeit"],
  ["privacy", "data", "details", "information"],
  ["restaurant", "table", "reservation", "dinner", "book", "booking"],
  ["hotel", "apartment", "shortlet", "airbnb", "accommodation", "stay"],
  ["flight", "ticket", "fare", "airline"],
  ["passport", "visa", "embassy"],
  ["application", "appointment", "form"],
  ["job", "task", "errand", "request"],
  ["christmas", "festive", "seasonal", "december"],
  ["photo", "picture", "screenshot", "image"],
  ["decor", "decorate", "decoration"],
  ["regular", "weekly", "week", "repeat", "recurring"],
  ["nigeria", "nigerian"],
  ["collect", "collection", "pickup", "fetch"],
  ["proof", "photo", "picture", "evidence", "receipt"],
  ["account", "register", "login", "signup"],
  ["illegal", "unsafe", "refuse", "decline"],
  ["grocery", "food", "market", "shopping"],
  ["generator", "solar", "inverter", "power"],
  ["party", "birthday", "celebration", "anniversary"],
  ["furniture", "sofa", "assembled"],
  ["phone", "iphone", "laptop", "electronics", "charger"],
  ["car", "vehicle"],
  ["house", "home", "property"],
  ["move", "movers", "moving", "relocation", "packing"],
];
const PHRASES: [string | RegExp, string][] = [
  // How our customers say it, matched to the services it usually means.
  ["detty december", "concert reservation party"],
  ["owambe", "party"],
  ["gele", "fabric"],
  ["ankara", "fabric"],
  ["aso oke", "fabric"],
  ["adire", "fabric"],
  ["agbada", "tailoring"],
  ["jollof", "catering"],
  ["small chops", "catering"],
  ["nepa", "utility bill"],
  ["light bill", "utility bill"],
  ["gen", "generator"],
  ["japa", "visa"],
  ["ijgb", "abroad"],
  // "I'm in Toronto, can I use them?" is asking from abroad, whatever the city.
  [/\b(?:im|i am|i live|living|we live|i stay|based) in (?!lagos|abuja|nigeria|ibadan|jos|kano|enugu|port harcourt|lekki|ikeja|the)[a-z]+/g, "abroad"],
  ["how much", "cost"],
  ["how long do you keep", "retain"],
  ["how long we keep", "retain"],
  ["how long", "quickly"],
  ["how fast", "quickly"],
  ["how soon", "quickly"],
  ["how quick", "quickly"],
  ["same day", "sameday"],
  ["how do i know", "proof"],
  ["change my mind", "cancel"],
  ["change your mind", "cancel"],
  ["money back", "refund"],
  ["goes wrong", "wrong"],
  ["go wrong", "wrong"],
  ["sign up", "account"],
  ["log in", "account"],
  ["get in touch", "contact"],
  ["get hold of", "contact"],
  ["outside nigeria", "abroad"],
  ["phone number", "contact"],
  ["email address", "contact"],
  ["pick up", "pickup"],
  ["picked up", "pickup"],
  ["pick me up", "pickup"],
  ["pick us up", "pickup"],
  ["pick someone up", "pickup"],
  ["opening hours", "hours"],
  ["open on", "hours"],
];

/** Other ways people ask the site's own questions, by the question as it's written on the page. */
const ALSO_ASKED: Record<string, string[]> = {
  "How much does it cost?": ["What do you charge?", "What are your fees?"],
  "Where do you work?": ["Which areas or cities do you cover?", "Where are you based?", "Do you operate in my city?"],
  "How quickly can you help?": ["How long does it take?"],
  "Can I make a request from abroad?": ["I live abroad, can you help my family at home in Nigeria?"],
  "What we won’t take on": ["What do you refuse to do?"],
};

/** A row of zeros: the stand-in WhatsApp number, until the real one is set. */
const standIn = (number?: string | null) => !number || /0{6}/.test(number);

const GOOD = "Good to know";

export function factsFrom(d: DeskQueryResult): DeskContent {
  const { add: keep, done } = collect();
  /** A question that names no service should get the answer for the whole business, so those count for a little more. */
  const add: typeof keep = (f, hold) => keep(f.topic === GOOD ? { ...f, boost: 1.25 } : f, hold);
  const list = <T,>(v: T[] | null | undefined) => v ?? [];
  const from = (doc: { _id: string; _updatedAt: string }, docType: string) => ({ docId: doc._id, docType, updatedAt: doc._updatedAt });
  type Pair = { q?: string | null; a?: string | null; title?: string | null; body?: string | null; heading?: string | null };
  const pairs = (rows: Pair[] | null | undefined, base: { docId: string; docType: string; updatedAt: string }, key: string, topic: string, path: string, name = (t: string) => t) =>
    list(rows).forEach((r, i) => {
      const title = r.q ?? r.title ?? r.heading ?? "";
      add({ ...base, id: `${base.docId}.${key}.${i}`, question: title && name(title), answer: r.a ?? r.body ?? "", alts: ALSO_ASKED[title], topic, path });
    });

  // Answers written for the desk come first, so they win over a page that says the same question less well.
  for (const f of d.desk)
    add({
      ...from(f, "deskFact"),
      id: f._id,
      question: f.question ?? "",
      answer: f.answer ?? "",
      alts: list(f.alsoAsked),
      topic: f.topic || "Good to know",
      path: f.link ?? undefined,
      checkedOn: f.checkedOn ?? undefined,
    });

  const { settings, home, how, about, corporate, contact } = d;
  const COSTS = "Costs and payment";
  const reach: string[] = [];
  if (settings) {
    if (!standIn(settings.whatsappNumber)) reach.push(`WhatsApp: ${settings.whatsappDisplay} (https://wa.me/${settings.whatsappNumber})`);
    if (settings.email) reach.push(`Email: ${settings.email}`);
    if (settings.hours) reach.push(`Hours: ${settings.hours}`);
  }
  if (home) {
    const base = from(home, "homePage");
    add({ ...base, id: "homePage.offer", question: "What does Sorted by Us do?", answer: home.offerIntro ?? "", topic: GOOD, path: "/", keywords: `${home.offerHeading ?? ""} ${settings?.description ?? ""} service concierge`, alts: ["What is Sorted by Us?", "What services do you offer?"] });
    const steps = list(home.processSteps).filter((s) => s.title && s.body);
    add({ ...base, id: "homePage.steps", question: "How does it work?", answer: steps.map((s, i) => `${i + 1}. ${s.title}. ${s.body}`).join("\n"), topic: GOOD, path: "/how-it-works", alts: ["What are the steps?", "How do I make a request?", "What is the process?", "How do I order?", "How do I get started?"] });
    add({ ...base, id: "homePage.other", question: "What if it isn’t on your list?", answer: home.catchallBody ?? "", topic: GOOD, path: "/", alts: ["Unusual or special requests", "Something else"] });
    pairs(home.faqs, base, "faqs", GOOD, "/");
  }
  if (how) {
    const base = from(how, "howItWorksPage");
    pairs(how.faqs, base, "faqs", GOOD, "/how-it-works");
    pairs(how.costs, base, "costs", COSTS, "/how-it-works");
    pairs(how.wrong, base, "wrong", "If something goes wrong", "/how-it-works");
    const points = list(how.behindPoints).filter((p) => p.title && p.body);
    add({ ...base, id: "howItWorksPage.behind", question: "How do you choose suppliers?", answer: points.map((p) => `${p.title}. ${p.body}`).join("\n"), topic: GOOD, path: "/how-it-works", alts: ["Are your suppliers vetted?", "How do you check suppliers?"] });
  }
  if (contact) {
    const base = from(contact, "contactPage");
    add({ ...base, id: "contactPage.reach", question: "How do I contact you?", answer: [contact.heroIntro ?? "", ...reach].filter(Boolean).join("\n"), topic: GOOD, path: "/contact", alts: ["How fast do you reply?", "What are your opening hours?", "Can I speak to a person?"] });
  }
  if (about) {
    const base = from(about, "aboutPage");
    add({ ...base, id: "aboutPage.story", question: "Who are Sorted by Us?", answer: about.story ?? "", topic: "About us", path: "/about", alts: ["Who started it?", "Your story and background"] });
    add({ ...base, id: "aboutPage.where", question: "Which areas do you cover?", answer: list(about.whereList).map((w) => `- ${w}`).join("\n"), topic: "About us", path: "/about", alts: ["Which cities are you in?"] });
    // docs/brand-voice.md: "One person handles your request from start to finish" is waiting for the owner to confirm.
    const pending = (v: { body?: string | null }) => /one person handles/i.test(v.body ?? "");
    const values = list(about.values).filter((v) => v.title && v.body);
    add({ ...base, id: "aboutPage.values", question: "What can I count on?", answer: values.filter((v) => !pending(v)).map((v) => `- ${v.title}: ${v.body}`).join("\n"), topic: "About us", path: "/about" });
    for (const v of values.filter(pending)) add({ ...base, id: "aboutPage.values.pending", question: v.title!, answer: v.body!, topic: "About us", path: "/about" }, "Waiting for the owner to confirm it (brand voice doc)");
  }
  for (const s of d.services) {
    const base = from(s, "service");
    const path = `/services/${s.slug}`;
    const topic = s.title ?? "Services";
    const examples = list(s.examples).flatMap((e) => (e.text ? [e.text] : []));
    const offers = list(s.offers).filter((o) => o.title && o.body);
    add({
      ...base,
      id: `${s._id}.overview`,
      starter: true,
      question: `What’s included in ${topic}?`,
      answer: [s.intro, `Includes: ${offers.map((o) => o.title!.toLowerCase()).join(", ")}.`, examples.length ? `The kind of thing people ask for: ${examples.slice(0, 4).join("; ")}.` : ""].filter(Boolean).join("\n\n"),
      topic,
      path,
      keywords: `${s.tileSummary ?? ""} ${examples.join(" ")}`,
    });
    pairs(s.offers, base, "offers", topic, path);
    // Short questions like "Who do I pay?" only make sense next to their service, so they carry its name.
    pairs(s.faqs, base, "faqs", topic, path, (t) => `${t} (${topic})`);
  }
  if (corporate) {
    const base = from(corporate, "corporatePage");
    const path = "/corporate";
    const topic = "For companies";
    const offers = list(corporate.offers);
    add({ ...base, id: "corporatePage.overview", starter: true, question: "Do you work with companies?", answer: [corporate.heroIntro, corporate.offersIntro].filter(Boolean).join("\n\n"), topic, path, alts: ["What do you do for businesses?", "Corporate services"] });
    const models = list(corporate.models).filter((m) => m.title && m.body);
    add({ ...base, id: "corporatePage.models", question: "How can a company work with you?", answer: models.map((m) => `- ${m.title}: ${m.body} ${m.bestFor ? `${m.bestFor}.` : ""}`.trim()).join("\n"), topic, path, alts: ["Do you offer a retainer or monthly plan?", "Contract, project or subscription"] });
    offers.forEach((o, i) =>
      add({ ...base, id: `corporatePage.offers.${i}`, question: o.title ? `${o.title} for companies` : "", answer: [o.body, ...list(o.items).map((x) => `- ${x}`)].filter(Boolean).join("\n"), topic, path }),
    );
    pairs(corporate.people, base, "people", topic, path, (t) => `${t} for companies`);
    pairs(corporate.faqs, base, "faqs", topic, path, (t) => `${t} (companies)`);
  }
  for (const l of d.legal) {
    const path = l._id === "legal-terms" ? "/terms" : "/privacy";
    pairs(l.sections, from(l, "legalPage"), "sections", l.title ?? "Legal", path, (t) => `${t} (${(l.title ?? "legal").toLowerCase()})`);
  }
  return done([...reach, "Contact form: {site}/contact"], brandMap(d));
}

/**
 * Enough for an assistant to judge a request we've never named, from what the site already says. It may reason about
 * what we'd take on, never about prices or policies. Anything missing or unfinished in the content is left out.
 */
function brandMap(d: DeskQueryResult) {
  const said = (s?: string | null) => (s && !hasPlaceholder(s) ? s.trim() : "");
  const answerTo = (q: string) => said([...d.services.flatMap((s) => s.faqs ?? []).map((f) => ({ q: f.q, a: f.a })), ...(d.how?.wrong ?? []).map((w) => ({ q: w.title, a: w.body }))].find((f) => f.q === q)?.a);
  const rule = said(d.about?.values?.find((v) => /found, booked, bought or arranged/i.test(v.body ?? ""))?.body);
  const where = (d.about?.whereList ?? []).map(said).filter(Boolean);
  const limits = (
    [
      ["Not taken on", "What we won’t take on"],
      ["Weddings", "Do you plan weddings?"],
      ["Visas", "Can you help with visas?"],
    ] as const
  ).flatMap(([label, q]) => (answerTo(q) ? [`${label}: ${answerTo(q)}`] : []));
  const block = (title: string, lines: string[]) => (lines.length ? [`### ${title}`, "", ...lines.map((l) => `- ${l}`), ""] : []);
  return [
    "The services and requests on this website are examples, so a request doesn’t have to be named here. Work out what it involves (an occasion, an item, a trip, a job at home, someone to look after) and match each part to what we do.",
    "",
    ...(rule ? [`Our rule: ${rule}`, ""] : []),
    ...block("What we do", [
      ...d.services.map((s) => `${s.title}: ${[said(s.tileSummary), `Such as ${(s.offers ?? []).map((o) => o.title?.toLowerCase()).filter(Boolean).join(", ")}`].filter(Boolean).join(". ")}.`),
      ...(said(d.corporate?.heroIntro) ? [`For companies: ${said(d.corporate?.heroIntro)}`] : []),
    ]),
    ...block("Where", where),
    ...block("Limits", limits),
    ...block("What to tell the person", [
      "If it fits, say it’s the kind of thing we take on, which of our services it uses, and that we’ll confirm once they send a request at {site}/contact.",
      "Only give prices, timings, refunds and other policies if they’re written on this website. Every request gets its own quote.",
    ]),
  ]
    .join("\n")
    .trim();
}

// The CDN copy is quick and at most a minute behind; the desk keeps what it reads for a minute too.
const client = createClient({ projectId, dataset, apiVersion, useCdn: true, perspective: "published" });

export const searchFor = keywordSearch({ synonyms: SYNONYMS, phrases: PHRASES, ignore: ["Sorted by Us", "sortedbyus"] });

export const desk = createDesk({
  name: "Sorted by Us",
  basePath: "/ask",
  about: "Sorted by Us is a personal concierge in Nigeria, for people living here and abroad. Tell us what needs doing in Lagos, Abuja or elsewhere by arrangement, and we’ll get it sorted.",
  load: async () => factsFrom(await client.fetch(deskQuery)),
  createSearch: searchFor,
});
