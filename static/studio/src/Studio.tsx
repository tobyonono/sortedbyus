import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { SanityClient } from "@sanity/client";
import { useToast } from "@sanity/ui/toast";
import { applyPhoto, ControlSections, type PhotoTarget } from "../../../motion/studio/src/Controls";
import { MediaPicker } from "../../../motion/studio/src/MediaPicker";
import { baseId, isDraft, preferDrafts, slugify } from "../../../motion/studio/src/compositions";
import { SiteServices, useLoadSiteServices } from "../../../motion/studio/src/siteServices";
import { EditConflict, keepMine, saveGuard } from "../../../motion/studio/src/saveGuard";
import { uploadAsset } from "../../../motion/studio/src/uploadAsset";
import type { BaseData } from "../../../motion/engine";
import { SIZES, type StaticData, type StaticFormat } from "../../engine";
import { ExportDialog, type ExportedPage } from "./ExportDialog";
import { GroupFilter } from "../../../motion/studio/src/GroupFilter";
import { LayoutGrid, NewPiece } from "./NewPiece";
import { PageCanvas, Stage } from "./Stage";
import { asTemplate, autoTitle, GROUPS, layoutById, layoutField, readPiece, type Piece, type SavedExport, type StoredPiece } from "./layouts";

const TYPE = "staticPiece";
// ?p=<id> opens a piece
const linkedId = /\/static|\/harness\.html$/.test(window.location.pathname) ? new URLSearchParams(window.location.search).get("p") : null;
type Save = "saved" | "saving" | "unsaved" | "error";

// a stored row read once, so the library's thumbnails only redraw when their own piece changes
const read = new WeakMap<StoredPiece, Piece>();
const pieceOf = (row: StoredPiece) => read.get(row) ?? (read.set(row, readPiece(row)), read.get(row)!);
const Thumb = memo(function Thumb({ piece }: { piece: Piece }) {
  const layout = layoutById(piece.layout);
  return <span className="comp-thumb">{layout && <PageCanvas layout={layout} data={piece.data} page={0} across={80} fadeIn />}</span>;
});

/** The whole Static studio. `client` is the signed-in user's Sanity client from the host (the Studio tool). */
export function Studio({ client }: { client: SanityClient }) {
  const siteServices = useLoadSiteServices(client);
  const [rows, setRows] = useState<StoredPiece[] | null>(null);
  const [doc, setDoc] = useState<Piece | null>(null);
  const [page, setPage] = useState(0);
  const [save, setSave] = useState<Save>("saved");
  const [savedTick, setSavedTick] = useState(0);
  const [past, setPast] = useState<StaticData[]>([]);
  const [future, setFuture] = useState<StaticData[]>([]);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const [nameFocus, setNameFocus] = useState<string | null>(null);
  const [picker, setPicker] = useState<(PhotoTarget & { documentId: string }) | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const toast = useToast();
  const fail = useCallback(
    (title: string, e: unknown) => toast.push({ status: "error", title, description: String((e as Error)?.message ?? e), closable: true, duration: 8000 }),
    [toast],
  );
  const latest = useRef<Piece | null>(null);
  const pending = useRef<Piece | null>(null);
  const saving = useRef<Promise<boolean> | null>(null);
  const timer = useRef(0);
  const openRequest = useRef(0);
  const [guard] = useState(() => saveGuard(client));

  const refresh = useCallback(
    () =>
      client
        .fetch<StoredPiece[]>(`*[_type == $t] | order(_updatedAt desc){..., "saved": exports[]{_key, format, page, createdAt, filename, "url": image.asset->url}}`, { t: TYPE })
        .then((all) => {
          const list = [...preferDrafts(all).values()];
          setRows(list);
          return list;
        })
        .catch((e) => (fail("Couldn’t load the library", e), [] as StoredPiece[])),
    [client, fail],
  );

  /** Write pending edits in order. A failed write keeps the latest snapshot to retry. */
  const saveNow = useCallback((): Promise<boolean> => {
    window.clearTimeout(timer.current);
    if (saving.current) return saving.current;
    if (!pending.current) return Promise.resolve(true);
    setSave("saving");
    const flush = async () => {
      try {
        while (pending.current) {
          const d = pending.current;
          try {
            await guard.save(d._id, { title: d.title, named: d.named, layout: d.layout, [layoutField(d.layout)]: d.data });
          } catch (e) {
            if (!(e instanceof EditConflict)) throw e;
            guard.see(e.theirs);
            if (keepMine(d.title)) continue;
            const theirs = readPiece(e.theirs as unknown as StoredPiece);
            pending.current = null;
            latest.current = theirs;
            setDoc(theirs);
            setPast([]);
            setFuture([]);
            setSave("saved");
            return false;
          }
          if (pending.current === d) pending.current = null;
          setRows((r) => r?.map((x) => (x._id === d._id ? { ...x, title: d.title, named: d.named, [layoutField(d.layout)]: d.data, _updatedAt: new Date().toISOString() } : x)) ?? r);
        }
        setSave("saved");
        setSavedTick((n) => n + 1);
        return true;
      } catch (e) {
        setSave("error");
        fail("Couldn’t save", e);
        return false;
      }
    };
    saving.current = flush().finally(() => {
      saving.current = null;
    });
    return saving.current;
  }, [guard, fail]);

  const select = useCallback((next: Piece | null) => {
    latest.current = next;
    setDoc(next);
    setPage(0);
    setPicker(null);
    setExporting(false);
    setPast([]);
    setFuture([]);
    setSave("saved");
    const url = new URL(window.location.href);
    if (next) url.searchParams.set("p", baseId(next._id));
    else url.searchParams.delete("p");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const open = useCallback(
    async (row: StoredPiece) => {
      const request = ++openRequest.current;
      // the list's copy of the open piece can be older than what's on screen, so clicking it changes nothing
      if (!(await saveNow()) || request !== openRequest.current || latest.current?._id === row._id) return;
      // read it again: someone may have changed it since the list loaded
      const fresh = await client.getDocument<StoredPiece>(row._id).catch((e) => (fail("Couldn’t open that piece", e), undefined));
      if (!fresh || request !== openRequest.current) return;
      // edits can arrive while the next piece is loading
      while (pending.current) if (!(await saveNow()) || request !== openRequest.current) return;
      guard.see(fresh);
      select(readPiece(fresh));
    },
    [client, guard, saveNow, select, fail],
  );

  useEffect(() => {
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      if (!pending.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, []);

  useEffect(() => {
    void refresh().then((list) => {
      const first = (linkedId && list.find((r) => baseId(r._id) === linkedId)) || list[0];
      if (!first || latest.current) return;
      guard.see(first);
      select(readPiece(first));
    });
  }, [guard, refresh, select]);

  const update = (next: Piece) => {
    latest.current = next;
    pending.current = next;
    setDoc(next);
    setSave("unsaved");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void saveNow(), 500);
  };
  const edit = (data: StaticData) => {
    const current = latest.current;
    if (!current) return;
    setPast((p) => [...p.slice(-80), current.data]);
    setFuture([]);
    update(follow({ ...current, data }));
  };
  /** Until someone names a piece, its name follows its copy. */
  const follow = (p: Piece): Piece => {
    const l = layoutById(p.layout);
    return p.named || !l ? p : { ...p, title: autoTitle(l, p.data) };
  };
  const undo = () => {
    if (!doc || !past.length) return;
    setFuture((f) => [doc.data, ...f]);
    update(follow({ ...doc, data: past[past.length - 1] }));
    setPast((p) => p.slice(0, -1));
  };
  const redo = () => {
    if (!doc || !future.length) return;
    setPast((p) => [...p, doc.data]);
    update(follow({ ...doc, data: future[0] }));
    setFuture((f) => f.slice(1));
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "z") return;
      if (document.querySelector(".studio .modal-scrim[open]")) return;
      if (e.target instanceof Element && e.target.closest("input, textarea")) return;
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const create = async (layoutId: string, from?: Piece) => {
    if (!(await saveNow())) return;
    const l = layoutById(layoutId)!;
    const created = await client
      .create({
        _type: TYPE,
        // a copy is named after its original; a new piece is named from its own words until someone names it
        title: from ? uniqueName(`${from.title} copy`, (rows ?? []).map((r) => r.title)) : autoTitle(l, l.defaults),
        named: !!from,
        layout: l.id,
        [layoutField(l.id)]: from ? from.data : l.defaults,
      })
      .catch((e) => (fail("Couldn’t create it", e), null));
    if (!created) return;
    await refresh();
    setChoosing(false);
    ++openRequest.current;
    guard.see(created);
    select(readPiece(created as unknown as StoredPiece));
  };

  const remove = async (row: StoredPiece) => {
    if (!confirm(`Delete “${row.title}”? Images already saved to the media library stay there.`)) return;
    try {
      await client.transaction().delete(baseId(row._id)).delete(`drafts.${baseId(row._id)}`).commit();
    } catch (e) {
      return fail("Couldn’t delete it", e);
    }
    if (latest.current && baseId(latest.current._id) === baseId(row._id)) {
      ++openRequest.current;
      pending.current = null;
      select(null);
    }
    toast.push({ status: "success", title: `Deleted “${row.title}”` });
    const list = await refresh();
    if (latest.current || !list[0]) return;
    guard.see(list[0]);
    select(readPiece(list[0]));
  };

  /** Upload each page to the media library and list it on the piece. */
  const saveExport = async (id: string, format: StaticFormat, files: ExportedPage[]) => {
    const items: (SavedExport & { image: unknown })[] = [];
    for (const f of files) {
      const asset = await uploadAsset(client, "image", f.blob, { filename: f.filename, contentType: "image/png" });
      items.push({
        _key: crypto.randomUUID().slice(0, 12), format, page: f.page + 1, createdAt: new Date().toISOString(), filename: f.filename, url: asset.url,
        image: { _type: "image", asset: { _type: "reference", _ref: asset._id } },
      });
    }
    await client.patch(id).setIfMissing({ exports: [] }).append("exports", items.map((item) => ({ ...item, url: undefined }))).commit();
    setRows((r) => r?.map((x) => (x._id === id ? { ...x, saved: [...(x.saved ?? []), ...items] } : x)) ?? r);
    toast.push({ status: "success", title: files.length === 1 ? "Saved to the media library" : `Saved ${files.length} images to the media library`, description: "They’re listed under Exports." });
  };

  const layout = doc ? layoutById(doc.layout) : null;
  const q = query.trim().toLowerCase();
  const shown = (rows ?? []).filter((r) => {
    const l = layoutById(r.layout);
    return (!group || l?.group === group) && (!q || `${r.title} ${l?.name ?? ""}`.toLowerCase().includes(q));
  });
  const saved = doc ? (rows?.find((r) => r._id === doc._id)?.saved ?? []) : [];

  const item = (r: StoredPiece) => {
    const l = layoutById(r.layout);
    const on = !!doc && baseId(doc._id) === baseId(r._id);
    // the open piece shows what you are making now, not what was last saved
    const piece = on ? doc : pieceOf(r);
    const count = l ? l.pages(piece.data).length : 0;
    return (
      <li key={r._id} className={on ? "is-on" : ""}>
        <button className="comp" onClick={() => void open(r)}>
          <Thumb piece={piece} />
          <span className="comp-text">
            <strong>
              <span className="comp-title">{piece.title || "Untitled"}</span>
            </strong>
            <small className="comp-meta">
              {isDraft(r._id) && <em className="badge">Draft</em>}
              <span className="comp-where">{[l?.name, count > 1 ? `${count} pages` : ""].filter(Boolean).join(" · ")}</span>
              <span className="comp-when">{ago(r._updatedAt).replace(" ago", "")}</span>
            </small>
          </span>
        </button>
        <details className="comp-menu">
          <summary aria-label="More">⋯</summary>
          <div>
            <button
              onClick={(e) => {
                closeMenu(e.currentTarget);
                setNameFocus(r._id);
                if (!on) void open(r);
              }}
            >
              Rename
            </button>
            <button
              onClick={(e) => {
                closeMenu(e.currentTarget);
                void create(r.layout, piece);
              }}
            >
              Duplicate
            </button>
            <button
              className="danger"
              onClick={(e) => {
                closeMenu(e.currentTarget);
                void remove(r);
              }}
            >
              Delete
            </button>
          </div>
        </details>
      </li>
    );
  };

  return (
    <SiteServices.Provider value={siteServices}>
      <div className="studio static-studio">
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand-mark">
              <span>Static</span>
            </div>
            {doc ? (
              <span className="title-wrap">
                <input
                  key={doc._id}
                  className="title-input"
                  value={doc.title}
                  placeholder="Untitled"
                  onChange={(e) => update({ ...doc, title: e.target.value, named: true })}
                  // cleared: the name goes back to following the copy
                  onBlur={() => !doc.title.trim() && update(follow({ ...doc, named: false }))}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === "Escape") && e.currentTarget.blur()}
                  aria-label="Name"
                  ref={(el) => {
                    if (el && nameFocus && baseId(nameFocus) === baseId(doc._id)) {
                      el.focus();
                      el.select();
                      setNameFocus(null);
                    }
                  }}
                />
                <button className="title-edit" aria-label="Rename" title="Rename" onClick={() => setNameFocus(doc._id)}>
                  <svg viewBox="0 0 16 16" aria-hidden><path d="m10.5 3 2.5 2.5L6 12.5l-3 .5.5-3z" /></svg>
                </button>
              </span>
            ) : (
              <span className="title-input" />
            )}
            <span className="save-slot" aria-live="polite">
              {save === "unsaved" || save === "saving" ? (
                <span className="save">Saving…</span>
              ) : save === "error" ? (
                <button className="btn ghost small save-error" onClick={() => void saveNow()}>
                  Retry save
                </button>
              ) : savedTick > 0 ? (
                <span key={savedTick} className="save save-saved">
                  Saved
                </span>
              ) : null}
            </span>
          </div>
          <div className="topbar-centre">
            {doc && layout && layout.formats.length > 1 && (
              <div className="seg formats-seg" role="radiogroup" aria-label="Format">
                {layout.formats.map((f) => (
                  <button key={f} role="radio" aria-checked={doc.data.format === f} className={doc.data.format === f ? "is-on" : ""} title={SIZES[f].note} onClick={() => edit({ ...doc.data, format: f })}>
                    {SIZES[f].label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="topbar-right">
            <button className="icon-btn" onClick={undo} disabled={!past.length} aria-label="Undo">
              <svg viewBox="0 0 16 16"><path d="M6 4 3 7l3 3M3 7h6.5a3.5 3.5 0 0 1 0 7H8" /></svg>
            </button>
            <button className="icon-btn" onClick={redo} disabled={!future.length} aria-label="Redo">
              <svg viewBox="0 0 16 16"><path d="m10 4 3 3-3 3m3-3H6.5a3.5 3.5 0 0 0 0 7H8" /></svg>
            </button>
            <button className="btn ghost" disabled={!doc || !layout} onClick={() => void saveNow().then((ok) => ok && setExporting(true))}>
              <svg viewBox="0 0 16 16" aria-hidden><path d="M8 2v8m-3.5-3.5L8 10l3.5-3.5M3 13h10" /></svg>
              Export
            </button>
          </div>
        </header>

        <nav className="sidebar">
          <div className="sidebar-head">
            <h2>Library</h2>
            <button className="btn primary small" onClick={() => setChoosing(true)}>
              <svg viewBox="0 0 16 16" aria-hidden><path d="M8 3v10M3 8h10" /></svg>
              New
            </button>
          </div>
          <div className="side-search">
            <svg viewBox="0 0 16 16" aria-hidden><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>
            <input className="input" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && (setQuery(""), e.currentTarget.blur())} aria-label="Search the library" />
          </div>
          {!!rows?.length && (
            <div className="side-filters">
              <GroupFilter groups={GROUPS} value={group} onChange={setGroup} label="Show pieces for" />
            </div>
          )}
          <div className="comp-groups">
            {q && <h3 className="comp-group-title">{shown.length ? `${shown.length} found` : "Nothing found"}</h3>}
            {!q && !!rows?.length && !shown.length && <h3 className="comp-group-title">Nothing under {group} yet</h3>}
            <ul className="comp-list flat">{shown.map(item)}</ul>
          </div>
        </nav>

        <main className="main">
          {doc && layout ? (
            <Stage key={doc._id} layout={layout} data={doc.data} page={page} onPage={setPage} />
          ) : rows && !rows.length ? (
            <div className="first-run">
              <header>
                <h2>Make your first piece</h2>
                <p>Pick a layout to start. It opens with real words from the site, and saves to Sanity as you go.</p>
              </header>
              <LayoutGrid onPick={(id) => void create(id)} />
            </div>
          ) : doc && !layout ? (
            <div className="empty">
              <h2>Unknown layout “{doc.layout}”</h2>
            </div>
          ) : (
            <div className="empty">
              <p>Loading…</p>
            </div>
          )}
        </main>

        {doc && layout && (
          <aside className="panel">
            <div className="panel-head">
              <p className="panel-kind">{layout.name}</p>
              <p className="panel-desc">{layout.description}</p>
            </div>
            {!!layout.presets?.length && (
              <section className="section">
                <div className="section-head static">
                  <span>Start from</span>
                </div>
                <div className="section-body">
                  <select
                    className="input"
                    aria-label="Start from"
                    value=""
                    onChange={(e) => {
                      const preset = layout.presets![Number(e.target.value)];
                      if (preset) edit({ ...doc.data, ...preset.data });
                    }}
                  >
                    <option value="">Choose from the site’s own words…</option>
                    {layout.presets.map((p, i) => (
                      <option key={i} value={i}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                  <p className="hint">Real requests and approved lines. Picking one fills the copy below.</p>
                </div>
              </section>
            )}
            <ControlSections
              template={asTemplate(layout)}
              data={doc.data as unknown as BaseData}
              onChange={(next) => edit(next as unknown as StaticData)}
              onPickImage={(target) => setPicker({ ...target, documentId: doc._id })}
            />
            <section className="section">
              <div className="section-head static">
                <span>Exports</span>
                <span className="field-value">{saved.length}</span>
              </div>
              <div className="section-body">
                {saved.length ? (
                  <ul className="export-list">
                    {[...saved].reverse().map((s) => (
                      <li key={s._key}>
                        <span className="export-meta">
                          <strong>{s.filename}</strong>
                          <small>{[SIZES[s.format as StaticFormat]?.label ?? s.format, ago(s.createdAt)].join(" · ")}</small>
                        </span>
                        {s.url && (
                          <a href={`${s.url}?dl=${encodeURIComponent(s.filename)}`} target="_blank" rel="noreferrer">
                            Download
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="hint">Images you save to Sanity are listed here, and in the media library.</p>
                )}
              </div>
            </section>
          </aside>
        )}

        {choosing && (
          <NewPiece
            onClose={() => setChoosing(false)}
            onPick={(id) => {
              setChoosing(false);
              void create(id);
            }}
          />
        )}
        {picker && (
          <MediaPicker
            client={client}
            onClose={() => setPicker(null)}
            onPick={(value) => {
              setPicker(null);
              const current = latest.current;
              if (current?._id !== picker.documentId) return;
              const data = applyPhoto(current.data as unknown as BaseData, picker, value) as unknown as StaticData;
              if (data !== current.data) edit(data);
            }}
          />
        )}
        {exporting && doc && layout && (
          <ExportDialog
            title={doc.title}
            slug={slugify(doc.title)}
            layout={layout}
            data={doc.data}
            page={Math.min(page, layout.pages(doc.data).length - 1)}
            onSave={(files) => saveExport(doc._id, doc.data.format, files)}
            onClose={() => setExporting(false)}
          />
        )}
      </div>
    </SiteServices.Provider>
  );
}

function closeMenu(el: HTMLElement) {
  const d = el.closest("details");
  if (d) d.open = false;
}

/** "Brand line", or "Brand line 2" (3, 4…) if that name is taken. */
function uniqueName(base: string, taken: string[]) {
  const names = new Set(taken.map((t) => t.trim().toLowerCase()));
  if (!names.has(base.toLowerCase())) return base;
  let n = 2;
  while (names.has(`${base} ${n}`.toLowerCase())) n++;
  return `${base} ${n}`;
}

/** "just now", "5 min ago", "3 h ago", "2 d ago", then the date. */
function ago(iso?: string) {
  if (!iso) return "";
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 7 * 86400) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}
