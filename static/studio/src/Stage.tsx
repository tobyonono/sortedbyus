import { useEffect, useReducer, useRef, useState } from "react";
import { loadFonts, onImageLoad } from "../../../motion/studio/src/media";
import { onTexture, SIZES, sizeOf, type Layout, type StaticData } from "../../engine";
import { drawPage, prepare } from "./render";

/** A page of a piece, drawn small or large. Redraws when a font, photo or painted ground arrives. */
export function PageCanvas({ layout, data, page, guides, across, fadeIn }: { layout: Layout; data: StaticData; page: number; guides?: boolean; /** Draw it this many pixels wide (thumbnails); full size without. */ across?: number; /** Fade in once its fonts, photos and grounds are there (the picker and export previews), so it never pops in half-drawn. */ fadeIn?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [, redraw] = useReducer((x: number) => x + 1, 0);
  useEffect(() => {
    void loadFonts().then(redraw);
    const offImage = onImageLoad(redraw);
    const offTexture = onTexture(redraw);
    return () => {
      offImage();
      offTexture();
    };
  }, []);
  // start loading this piece's photos and grounds; each redraws the page as it lands
  const needs = JSON.stringify([layout.images(data), layout.textures(data), data.format]);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    void prepare(layout, data).then(() => live && setReady(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needs]);
  useEffect(() => {
    if (ref.current) drawPage(ref.current, layout, data, page, guides, across);
  });
  return <canvas ref={ref} className={fadeIn ? `fade-in${ready ? " is-ready" : ""}` : undefined} />;
}

/** The stage: the current page large, and under it the pages to step through (where the motion studio has its timeline). */
export function Stage({ layout, data, page, onPage }: { layout: Layout; data: StaticData; page: number; onPage: (page: number) => void }) {
  const pages = layout.pages(data);
  const current = Math.min(page, pages.length - 1);
  const [w, h] = sizeOf(data.format);
  const story = data.format === "story";
  const [guides, setGuides] = useState(true);
  // "Painting…" shows until the grounds this piece needs now have been painted
  const needs = JSON.stringify([layout.textures(data), data.format]);
  const [painted, setPainted] = useState("");
  useEffect(() => {
    let live = true;
    void prepare(layout, data).then(() => live && setPainted(needs));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needs]);
  const painting = painted !== needs;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("input, textarea, select, [contenteditable]") || document.querySelector(".studio .modal-scrim[open]")) return;
      if (e.key === "ArrowRight") onPage(Math.min(pages.length - 1, current + 1));
      if (e.key === "ArrowLeft") onPage(Math.max(0, current - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, pages.length, onPage]);

  return (
    <section className="stage">
      <div className="stage-canvas">
        <PageCanvas layout={layout} data={data} page={current} guides={story && guides} />
        {painting && <span className="stage-loading">Painting…</span>}
      </div>
      <div className="timeline">
        <div className="transport">
          <button className="icon-btn" disabled={current === 0} onClick={() => onPage(current - 1)} aria-label="Previous page">
            <svg viewBox="0 0 16 16"><path d="m10 3-5 5 5 5" /></svg>
          </button>
          <button className="icon-btn" disabled={current >= pages.length - 1} onClick={() => onPage(current + 1)} aria-label="Next page">
            <svg viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" /></svg>
          </button>
        </div>
        <span className="timecode">
          {current + 1} / {pages.length}
        </span>
        <div className="page-strip">
          {pages.map((label, i) => (
            <button key={i} className={`page-thumb${i === current ? " is-on" : ""}`} onClick={() => onPage(i)} aria-label={`Page ${i + 1}: ${label}`} title={label}>
              <PageCanvas layout={layout} data={data} page={i} across={120} />
            </button>
          ))}
        </div>
        {story && (
          <label className="guides-toggle">
            <input type="checkbox" checked={guides} onChange={(e) => setGuides(e.target.checked)} />
            Keep-clear guides
          </label>
        )}
        <span className="stage-meta">
          {SIZES[data.format].label} · {w}×{h} · PNG
        </span>
      </div>
    </section>
  );
}
