// The Static studio as a Sanity Studio tool: sortedbyus.com/studio/static. Stills for social and print from
// the brand's layouts, made the way the Motion tool makes videos. Uses the signed-in user's client, so it
// reads and writes the site's own dataset and media library.
import { ImageIcon } from "@sanity/icons/Image";
import { useClient, type Tool } from "sanity";
import { Studio } from "./Studio";
import "../../../motion/studio/src/studio.css";
import "./static.css";

function StaticTool() {
  const client = useClient({ apiVersion: "2025-02-19" });
  return (
    <div style={{ display: "flex", height: "100%", minHeight: 0 }}>
      <Studio client={client} />
    </div>
  );
}

export const staticTool: Tool = {
  name: "static",
  title: "Static",
  icon: ImageIcon,
  component: StaticTool,
};
