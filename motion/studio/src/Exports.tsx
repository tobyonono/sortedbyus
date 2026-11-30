// Exports saved to Sanity for the open composition: newest first, each with a
// download link. Files live in the Sanity media library as video files. Each can be approved for
// channels, or rejected with a note saying what needs to change.
import { useRef, useState } from "react";
import { aspectLabel, brand, type FormatKey } from "../../engine";

export interface SavedExport {
  _key: string;
  format: FormatKey;
  fps: number;
  seconds: number;
  createdAt: string;
  url?: string;
  size?: number;
  filename?: string;
  /** Channels this video is approved for (brand.channels values). */
  approvedFor?: string[];
  /** Why it was rejected, when someone has rejected it. Approving it again clears this. */
  rejectedNote?: string;
  rejectedAt?: string;
}

/** Where an export stands in review: approved for at least one channel, rejected with a note, or neither. */
export type Review = { approvedFor: string[]; rejectedNote?: string; rejectedAt?: string };

/** The Sanity patch for an export's review: set what's there, unset a cleared rejection. */
export function reviewPatch(key: string, r: Review) {
  const at = (f: string) => `exports[_key=="${key}"].${f}`;
  const set: Record<string, unknown> = { [at("approvedFor")]: r.approvedFor };
  const unset: string[] = [];
  if (r.rejectedNote) {
    set[at("rejectedNote")] = r.rejectedNote;
    set[at("rejectedAt")] = r.rejectedAt;
  } else unset.push(at("rejectedNote"), at("rejectedAt"));
  return { set, unset };
}

const CHANNEL_LABEL = Object.fromEntries(
  brand.channels.map((c) => [c.value, c.label]),
);

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function Exports({
  items,
  onReview,
}: {
  items: SavedExport[] | null | undefined;
  /** Save an export's review: the channels it's approved for, or a rejection with a note. */
  onReview?: (key: string, review: Review) => void;
}) {
  return (
    <section className="section exports">
      <div className="section-head static">
        <span>Exports</span>
        {items && <span className="field-value">{items.length}</span>}
      </div>
      <div className="section-body">
        {items === undefined ? (
          <p className="hint">Loading exports…</p>
        ) : items === null ? (
          <p className="hint">Couldn’t load exports.</p>
        ) : items.length ? (
          <ul className="export-list">
            {[...items].reverse().map((e) => (
              <li key={e._key}>
                <span className="export-meta">
                  <strong>
                    {aspectLabel(e.format)} · {e.seconds.toFixed(1)} s · {e.fps}{" "}
                    fps
                  </strong>
                  <small>
                    {when(e.createdAt)}
                    {e.size ? ` · ${(e.size / 1e6).toFixed(1)} MB` : ""}
                  </small>
                  {!!e.approvedFor?.length && (
                    <span className="export-approved">
                      {e.approvedFor.map((c) => (
                        <em key={c} className="badge approved">
                          {CHANNEL_LABEL[c] ?? c}
                        </em>
                      ))}
                    </span>
                  )}
                  {e.rejectedNote && (
                    <span className="export-rejected">
                      <em className="badge rejected">Rejected</em>
                      <span className="rejected-note">{e.rejectedNote}</span>
                    </span>
                  )}
                </span>
                <span className="export-actions">
                  {onReview && (
                    <details className="comp-menu approve-menu">
                      <summary className="btn ghost small">Approve</summary>
                      <div role="group" aria-label="Approved for">
                        <p className="approve-head">Approved for</p>
                        {brand.channels.map((c) => {
                          const on = !!e.approvedFor?.includes(c.value);
                          return (
                            <label key={c.value} className="approve-option">
                              <input
                                type="checkbox"
                                checked={on}
                                // approving for a channel clears a rejection
                                onChange={() =>
                                  onReview(e._key, {
                                    approvedFor: on
                                      ? (e.approvedFor ?? []).filter(
                                          (x) => x !== c.value,
                                        )
                                      : [...(e.approvedFor ?? []), c.value],
                                  })
                                }
                              />
                              {c.label}
                            </label>
                          );
                        })}
                      </div>
                    </details>
                  )}
                  {onReview && <RejectMenu item={e} onReview={onReview} />}
                  {e.url && (
                    <a
                      className="btn ghost small"
                      href={`${e.url}?dl=${encodeURIComponent(e.filename ?? "")}`}
                    >
                      Download
                    </a>
                  )}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="hint">
            Videos you export are kept here, saved in Sanity.
          </p>
        )}
      </div>
    </section>
  );
}

/** Reject an export with a note saying why (it clears any approvals), or take a rejection back. */
function RejectMenu({ item, onReview }: { item: SavedExport; onReview: (key: string, review: Review) => void }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const [note, setNote] = useState(item.rejectedNote ?? "");
  const close = () => ref.current?.removeAttribute("open");
  return (
    <details ref={ref} className="comp-menu approve-menu reject-menu">
      <summary className="btn ghost small">{item.rejectedNote ? "Rejected" : "Reject"}</summary>
      <form
        onSubmit={(ev) => {
          ev.preventDefault();
          if (!note.trim()) return;
          onReview(item._key, { approvedFor: [], rejectedNote: note.trim(), rejectedAt: new Date().toISOString() });
          close();
        }}
      >
        <label className="approve-head" htmlFor={`reject-${item._key}`}>
          What needs to change?
        </label>
        <textarea id={`reject-${item._key}`} className="reject-note" rows={3} value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="The second line is hard to read on the photo" required />
        <div className="reject-actions">
          {item.rejectedNote && (
            <button
              type="button"
              className="btn ghost small"
              onClick={() => {
                onReview(item._key, { approvedFor: item.approvedFor ?? [] });
                setNote("");
                close();
              }}
            >
              Take back
            </button>
          )}
          <button type="submit" className="btn small" disabled={!note.trim()}>
            {item.rejectedNote ? "Update" : "Reject"}
          </button>
        </div>
      </form>
    </details>
  );
}
