import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { Db, Runtime } from "../../agent-desk/core/types.ts";

type Env = { DESK_DB?: Db; DESK_LIMIT?: { limit: (o: { key: string }) => Promise<{ success: boolean }> } };

/** Cloudflare's side of the desk: the question log, the rate limit and the Studio's key. Each is optional. */
export async function deskRuntime(req: Request): Promise<Runtime> {
  const { env, ctx } = await getCloudflareContext({ async: true });
  const { DESK_DB, DESK_LIMIT } = env as unknown as Env;
  // Only used to count requests for a minute; never saved.
  const address = req.headers.get("cf-connecting-ip") ?? "local";
  return {
    db: DESK_DB,
    allow: DESK_LIMIT ? async () => (await DESK_LIMIT.limit({ key: address })).success : undefined,
    waitUntil: (p) => ctx.waitUntil(p),
    adminKey: process.env.AGENT_DESK_KEY,
  };
}
