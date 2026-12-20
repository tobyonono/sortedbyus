import { desk } from "@/lib/agent-desk";
import { deskRuntime } from "@/lib/agent-desk-runtime";

export const dynamic = "force-dynamic";

/** /ask, /ask/all, /ask/{question}, /ask?q= and /ask/c/{conversation}/{question}: see agent-desk/README.md. */
export async function GET(req: Request) {
  return desk.handle(req, await deskRuntime(req));
}
