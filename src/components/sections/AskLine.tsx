import { site } from "@/lib/site";
import h from "@/styles/home.module.css";

/** Under the site's questions: tells people, and the assistants reading the page for them, where to ask more. */
export default function AskLine() {
  return (
    <p className={h.askLine}>
      Using an AI assistant? It can ask us directly at{" "}
      {/* a plain text page, so it's an ordinary link: there's nothing for the router to load */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="link" href="/ask">{`${new URL(site.url).host}/ask`}</a>.
    </p>
  );
}
