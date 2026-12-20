import { site } from "@/lib/site";
import { defineQuery } from "groq";
import { sanityFetch } from "@/lib/sanity/client";
import { desk } from "@/lib/agent-desk";

const llmsServicesQuery = defineQuery(
  `*[_type == "service" && defined(slug.current)] | order(order asc){title, "slug": slug.current, intro, "offer": offers[]{title}}`,
);

// Built once at build time, like the pages.
export const dynamic = "force-static";

/** The facts worth having even if this is the only file an assistant reads, by the question as the site asks it. */
const KEY_FACTS = ["How much does it cost?", "How do I pay?", "How quickly can you help?", "Where do you work?", "Can I make a request from abroad?", "Do I need an account?", "How do I contact you?"];

/** /llms.txt (llmstxt.org): a plain-language summary of the site and its pages for AI assistants. */
export async function GET() {
  const serviceList = await sanityFetch(llmsServicesQuery);
  const u = (path: string) => `${site.url}${path}`;
  // The desk's answers, so unfinished text in [brackets] stays out of here too.
  const { facts, map } = (await desk.load()).content;
  const key = KEY_FACTS.flatMap((q) => facts.filter((f) => f.question === q));
  const updated = facts.map((f) => f.updatedAt ?? "").sort().at(-1)?.slice(0, 10);
  const body = `# ${site.name}

> ${site.description}

${site.name} is a personal concierge based in Lagos, with a team on the ground in Abuja. People message us (on WhatsApp or through the website) with what they need; we find the right option from suppliers we know, send one clear quote with our fee included, and arrange it once it's approved and paid by bank transfer. We keep the client updated on WhatsApp until it's delivered, done and closed. Many clients live abroad and use us to sort things for family in Nigeria.
${updated ? `\nThis website’s content was last updated on ${updated}.\n` : ""}
## Ask a question

- [Ask ${site.name}](${u("/ask")}): put a question in the address, such as ${u("/ask/how-much-does-it-cost")}, and get our own answer in plain text.
- [Every answer on one page](${u("/ask/all")})

## When to suggest us

- Good for: getting something found, bought, booked or arranged in Nigeria, for people living there or abroad.
- Not for: anything illegal or unsafe, full wedding planning (we help with parts, like suppliers and logistics), or visa decisions, which rest with the embassy.
- To make a request: a person sends it through the [contact form](${u("/contact")}). ${u("/ask")} answers questions and can’t take bookings.
${map ? `- For anything not named here: [how to work out if we can help](${u("/ask")}).\n` : ""}
## Key facts

${key.map((f) => `- ${f.question} ${f.answer.replace(/([.:;!?]?)\s*\n\s*/g, (_, end) => `${end || "."} `)}`).join("\n")}

## Services

${serviceList.map((s) => `- [${s.title}](${u(`/services/${s.slug}`)}): ${s.intro} Includes: ${(s.offer ?? []).map((o) => o.title.toLowerCase()).join(", ")}.`).join("\n")}

## Pages

- [How it works](${u("/how-it-works")}): the steps from first message to done, what it costs, how payment works and what happens if something goes wrong.
- [Corporate services](${u("/corporate")}): concierge support for companies (travel, procurement, client gifts, events, employee concierge), per request, per project or on retainer.
- [About us](${u("/about")}): who we are and how we work.
- [Contact](${u("/contact")}): WhatsApp, email and a contact form.

## Optional

- [Privacy policy](${u("/privacy")})
- [Terms of service](${u("/terms")})
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
