// Saves today's published content for the tests to run against: node --experimental-strip-types agent-desk/test/site/refresh.ts
import { writeFileSync } from "node:fs";
import { createClient } from "@sanity/client";
import { deskQuery } from "../../../src/lib/agent-desk.ts";
import { projectId, dataset, apiVersion } from "../../../src/lib/sanity/env.ts";

const client = createClient({ projectId, dataset, apiVersion, useCdn: false, perspective: "published" });
writeFileSync(new URL("./content.json", import.meta.url), `${JSON.stringify(await client.fetch(deskQuery), null, 1)}\n`);
