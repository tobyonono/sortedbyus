import { useEffect, useState } from "react";
import { HelpCircleIcon } from "@sanity/icons/HelpCircle";
import { Card } from "@sanity/ui";
import { useClient, type SanityClient, type Tool } from "sanity";
import { useRouter } from "sanity/router";
import { Desk } from "./Desk";
import "./desk.css";

/** The Studio's copy of the server's key. A dot in the id keeps a document out of a public dataset's public reads. */
const KEY_DOC = "secrets.agentDesk";
const readKey = async (client: SanityClient) => (await client.getDocument<{ _id: string; _type: string; _rev: string; _createdAt: string; _updatedAt: string; key?: string }>(KEY_DOC))?.key ?? null;

function DeskTool({ apiUrl }: { apiUrl: string }) {
  const client = useClient({ apiVersion: "2025-02-19" });
  const router = useRouter();
  const [key, setKey] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    let gone = false;
    readKey(client)
      .catch(() => null)
      .then((k) => !gone && setKey(k));
    return () => {
      gone = true;
    };
  }, [client]);

  return (
    <Card height="fill" overflow="auto">
      <Desk
        apiUrl={apiUrl}
        accessKey={key}
        onSaveKey={async (k) => {
          await client.createOrReplace({ _id: KEY_DOC, _type: "agentDeskSecret", key: k });
          setKey(k);
        }}
        onAnswer={async (question) => {
          const id = crypto.randomUUID();
          await client.create({ _id: `drafts.${id}`, _type: "deskFact", question: question.slice(0, 140), live: false });
          router.navigateIntent("edit", { id, type: "deskFact" });
        }}
        onOpen={(id, type) => router.navigateIntent("edit", { id, type })}
      />
    </Card>
  );
}

/** The Agent desk tab. `apiUrl` is where the site serves the desk's admin route. */
export const agentDeskTool = ({ apiUrl = "/api/desk" }: { apiUrl?: string } = {}): Tool => ({
  name: "agent-desk",
  title: "Agent desk",
  icon: HelpCircleIcon,
  component: () => <DeskTool apiUrl={apiUrl} />,
});
