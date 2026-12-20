import { desk } from "@/lib/agent-desk";
import { deskRuntime } from "@/lib/agent-desk-runtime";

export const dynamic = "force-dynamic";

/** What the Studio's Agent desk tab reads and writes. Needs the AGENT_DESK_KEY. */
const admin = async (req: Request) => desk.admin(req, await deskRuntime(req));
export { admin as GET, admin as POST, admin as OPTIONS };
