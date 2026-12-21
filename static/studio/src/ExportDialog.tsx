// Export: every page as a full-size PNG. Download them (one file, or a ZIP for several pages), or save them
// to the Sanity media library so the rest of the team can pick them up.
import { useState } from "react";
import { Modal } from "../../../motion/studio/src/Modal";
import { SIZES, sizeOf, type Layout, type StaticData } from "../../engine";
import { PageCanvas } from "./Stage";
import { placeholders } from "../../../motion/studio/src/placeholders";
import { download, renderPage, zip } from "./render";

export type ExportedPage = { page: number; filename: string; blob: Blob };

export function ExportDialog({ title, slug, layout, data, page, onSave, onClose }: {
  title: string;
  slug: string;
  layout: Layout;
  data: StaticData;
  page: number;
  onSave: (pages: ExportedPage[]) => Promise<void>;
  onClose: () => void;
}) {
  const pages = layout.pages(data);
  const [scope, setScope] = useState<"all" | "page">("all");
  const [busy, setBusy] = useState<"download" | "save" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = placeholders(data);
  const [w, h] = sizeOf(data.format);
  const chosen = scope === "all" ? pages.map((_, i) => i) : [page];

  const render = () =>
    Promise.all(
      chosen.map(async (i) => ({
        page: i,
        filename: `${slug}-${data.format}${pages.length > 1 ? `-${String(i + 1).padStart(2, "0")}` : ""}.png`,
        blob: await renderPage(layout, data, i),
      })),
    );
  const run = async (kind: "download" | "save") => {
    setBusy(kind);
    setError(null);
    try {
      const files = await render();
      if (kind === "save") await onSave(files);
      else if (files.length === 1) download(files[0].blob, files[0].filename);
      else download(await zip(files.map((f) => ({ name: f.filename, blob: f.blob }))), `${slug}-${data.format}.zip`);
      if (kind === "save") onClose();
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal className="export" label="Export" dismissible={!busy} onClose={onClose}>
      <header className="modal-head">
        <h2>Export “{title}”</h2>
        <button className="btn ghost small" disabled={!!busy} onClick={onClose}>
          Close
        </button>
      </header>
      <div className="modal-body">
        <div className="export-pages">
          {chosen.map((i) => (
            <span key={i} className="export-page">
              <PageCanvas layout={layout} data={data} page={i} across={360} fadeIn />
            </span>
          ))}
        </div>
        {pages.length > 1 && (
          <div className="field">
            <span className="field-label">Pages</span>
            <div className="seg full">
              <button className={scope === "all" ? "is-on" : ""} onClick={() => setScope("all")}>
                All {pages.length}
              </button>
              <button className={scope === "page" ? "is-on" : ""} onClick={() => setScope("page")}>
                Only page {page + 1}
              </button>
            </div>
          </div>
        )}
        <p className="hint">
          {chosen.length === 1 ? "One PNG" : `${chosen.length} PNGs`} at {w}×{h} ({SIZES[data.format].note}).
        </p>
        {!!open.length && (
          <p className="error" role="alert">
            Still to fill in: {open.join(", ")}. These are placeholders for the owner, so check them before this goes out.
          </p>
        )}
        {error && <p className="error">{error}</p>}
      </div>
      <footer className="modal-foot">
        <button className="btn ghost" disabled={!!busy} onClick={() => void run("download")}>
          {busy === "download" ? "Making…" : chosen.length > 1 ? "Download ZIP" : "Download PNG"}
        </button>
        <button className="btn primary" disabled={!!busy} onClick={() => void run("save")}>
          {busy === "save" ? "Saving…" : "Save to Sanity"}
        </button>
      </footer>
    </Modal>
  );
}
