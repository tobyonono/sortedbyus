import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

/** /robots.txt: open to all crawlers, pointing at the sitemap. (The workers.dev copy is kept out of search
 *  results by an X-Robots-Tag header, see next.config.ts.) */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // follow-up links under /ask/c/ never run out, so crawlers stay out of them; an assistant answering a person may go in
      { userAgent: "*", allow: "/", disallow: ["/v2", "/ask/c/"] },
      { userAgent: ["ChatGPT-User", "Claude-User", "Perplexity-User", "MistralAI-User", "Meta-ExternalFetcher"], allow: "/", disallow: ["/v2"] },
    ],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
