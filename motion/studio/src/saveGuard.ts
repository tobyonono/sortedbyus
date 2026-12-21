// Saves that never write over someone else's changes. Each save names the revision it was made from, so Sanity
// refuses it if the document has moved on. If only exports or reviews changed, it saves again from the new
// revision; if the words, photos or settings changed, it throws EditConflict and the studio asks what to do.
import type { SanityClient } from "@sanity/client";

type Stored = { _id: string; _rev?: string } & Record<string, unknown>;

export class EditConflict extends Error {
  theirs: Stored;
  constructor(theirs: Stored) {
    super("Someone else changed this while you were editing it.");
    this.theirs = theirs;
  }
}

/** Saved by the studio alongside the edits, or worked out from them, so a change here isn't a clash. */
const NOT_EDITS = new Set(["exports", "saved", "photoAssets", "services"]);
const inOrder = (_: string, v: unknown) =>
  v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v;
const contentOf = (d: Record<string, unknown>) => JSON.stringify(Object.fromEntries(Object.entries(d).filter(([k]) => !k.startsWith("_") && !NOT_EDITS.has(k))), inOrder);

export function saveGuard(client: SanityClient) {
  const seen = new Map<string, { rev: string; content: string }>();
  /** Remember the version being edited. Call it when a document is opened, not when a list refreshes. */
  const see = (d: Stored) => void (d._rev && seen.set(d._id, { rev: d._rev, content: contentOf(d) }));

  const save = async (id: string, set: Record<string, unknown>, unset: string[] = []) => {
    for (let tries = 0; ; tries++) {
      const known = seen.get(id);
      let patch = client.patch(id).set(set);
      if (unset.length) patch = patch.unset(unset);
      if (known) patch = patch.ifRevisionId(known.rev);
      try {
        return see((await patch.commit()) as Stored);
      } catch (e) {
        if (!known || tries > 4 || (e as { statusCode?: number }).statusCode !== 409) throw e;
        const now = await client.getDocument<Stored>(id);
        if (!now) throw e;
        const content = contentOf(now);
        // an earlier save of ours can get through even though its reply was lost
        const ours = contentOf({ ...Object.fromEntries(Object.entries(now).filter(([k]) => !unset.includes(k))), ...set });
        if (content !== known.content && content !== ours) throw new EditConflict(now);
        see(now);
      }
    }
  };
  return { see, save };
}

/** True to keep your version, false to load theirs. */
export const keepMine = (title: string) =>
  confirm(`Someone else changed “${title}” while you were editing it.\n\nOK keeps your version and replaces theirs. Cancel loads theirs and drops your latest changes.`);
