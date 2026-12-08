import { useState, type ReactNode } from "react";
import { brand, ENTRANCE_KINDS, ENTRANCE_LABELS, get, set, springPreset, springSettling, type BaseData, type Control, type EntranceValue, type SpringValue, type Template } from "../../engine";
import { SpringEditor } from "./SpringEditor";
import { resolveImage } from "./media";
import { useSiteServicesList } from "./siteServices";

type ListItem = Record<string, string> & { _key: string };
/** Where a picked photo goes: a list item's photo, or (no itemKey) a single photo field at `listKey`. */
export type PhotoTarget = { listKey: string; itemKey?: string; imageKey?: string };

export function applyPhoto(data: BaseData, target: PhotoTarget, value: string): BaseData {
  if (!target.itemKey || !target.imageKey) return get(data, target.listKey) === value ? data : set(data, target.listKey, value);
  const items = get(data, target.listKey) as ListItem[];
  const index = items.findIndex((item) => item._key === target.itemKey);
  if (index < 0 || items[index][target.imageKey] === value) return data;
  const next = [...items];
  next[index] = { ...items[index], [target.imageKey]: value };
  return set(data, target.listKey, next);
}

export function Controls({
  template,
  data,
  onChange,
  onPickImage,
  inert,
  children,
}: {
  template: Template<BaseData>;
  data: BaseData;
  onChange: (next: BaseData) => void;
  onPickImage: (target: PhotoTarget) => void;
  inert?: boolean;
  /** Extra sections after the controls (the exports list). */
  children?: ReactNode;
}) {
  return (
    <aside className="panel" inert={inert}>
      <div className="panel-head">
        <p className="panel-kind">{template.name}</p>
        <p className="panel-desc">{template.description}</p>
      </div>
      <ControlSections template={template} data={data} onChange={onChange} onPickImage={onPickImage} />
      {children}
    </aside>
  );
}

/** A template's settings, grouped into collapsible sections (the composition panel and reel screens). */
export function ControlSections({
  template,
  data,
  onChange,
  onPickImage,
}: {
  template: Template<BaseData>;
  data: BaseData;
  onChange: (next: BaseData) => void;
  onPickImage: (target: PhotoTarget) => void;
}) {
  const controls = template.controls.filter(
    (c) => c.type !== "format" && c.type !== "fps" && (!c.showWhen || get(data, c.showWhen.key) === c.showWhen.equals),
  );
  const groups = [...new Set(controls.map((c) => c.group))];
  const update = (key: string, value: unknown) => onChange(set(data, key, value));
  return (
    <>
      {groups.map((g) => (
        <Section key={g} title={g}>
          {controls
            .filter((c) => c.group === g)
            .map((c) => (
              <Field
                key={c.key}
                control={c}
                value={get(data, c.key)}
                // a levels control lists the words of the text fields it's about
                words={c.type === "levels" ? c.words.flatMap((k) => String(get(data, k) ?? "").split(/\s+/).filter(Boolean)) : undefined}
                onChange={(v) => update(c.key, v)}
                onPickImage={onPickImage}
              />
            ))}
        </Section>
      ))}
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <section className={`section${open ? "" : " is-closed"}`}>
      <button className="section-head" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>{title}</span>
        <svg viewBox="0 0 16 16" aria-hidden><path d="m4 6 4 4 4-4" /></svg>
      </button>
      {open && <div className="section-body">{children}</div>}
    </section>
  );
}

function Field({
  control: c,
  value,
  words,
  onChange,
  onPickImage,
}: {
  control: Control;
  value: unknown;
  words?: string[];
  onChange: (v: unknown) => void;
  onPickImage: (target: PhotoTarget) => void;
}) {
  switch (c.type) {
    case "levels": {
      const levels = (words ?? []).map((_, i) => Number((value as number[] | undefined)?.[i]) || 0);
      const set = (i: number, level: number) => onChange(levels.map((l, j) => (j === i ? Math.min(c.max, Math.max(c.min, level)) : l)));
      return (
        <div className="field">
          <span className="field-label">
            {c.label}
            {levels.some(Boolean) && (
              <button className="btn ghost small" onClick={() => onChange(levels.map(() => 0))}>
                Flatten
              </button>
            )}
          </span>
          {c.hint && <p className="hint">{c.hint}</p>}
          <ol className="list levels">
            {(words ?? []).map((word, i) => (
              <li key={i} className="list-row">
                <span className="level-word">{word}</span>
                <span className="field-value">{levels[i] > 0 ? `${levels[i]} up` : levels[i] < 0 ? `${-levels[i]} down` : "level"}</span>
                <button className="icon-btn subtle" aria-label={`Move “${word}” down a level`} disabled={levels[i] <= c.min} onClick={() => set(i, levels[i] - 1)}>
                  <svg viewBox="0 0 16 16"><path d="m4 6 4 4 4-4" /></svg>
                </button>
                <button className="icon-btn subtle" aria-label={`Move “${word}” up a level`} disabled={levels[i] >= c.max} onClick={() => set(i, levels[i] + 1)}>
                  <svg viewBox="0 0 16 16"><path d="m4 10 4-4 4 4" /></svg>
                </button>
              </li>
            ))}
          </ol>
        </div>
      );
    }
    case "text":
      return (
        <label className="field">
          <span className="field-label">{c.label}</span>
          <input className="input" value={(value as string) ?? ""} onChange={(e) => onChange(e.target.value)} />
        </label>
      );
    case "number": {
      const n = Number(value);
      const decimals = c.step < 0.1 ? 2 : c.step < 1 ? 1 : 0;
      return (
        <label className="field">
          <span className="field-label">
            {c.label}
            <span className="field-value">
              {n.toFixed(decimals)}
              {c.unit ? ` ${c.unit}` : ""}
            </span>
          </span>
          <input
            type="range"
            className="slider"
            min={c.min}
            max={c.max}
            step={c.step}
            value={n}
            style={{ ["--p" as string]: `${((n - c.min) / (c.max - c.min)) * 100}%` }}
            onChange={(e) => onChange(Number(e.target.value))}
          />
        </label>
      );
    }
    case "colour": {
      const name = value as string;
      const hex = (brand.palette as Record<string, string>)[name];
      return (
        <div className="field">
          <span className="field-label">
            {c.label}
            <span className="field-value">
              {name} <code>{hex}</code>
            </span>
          </span>
          <div className="swatches" role="radiogroup" aria-label={c.label} style={{ gridTemplateColumns: `repeat(${Object.keys(brand.palette).length}, 1fr)` }}>
            {Object.entries(brand.palette).map(([k, v]) => (
              <button
                key={k}
                role="radio"
                aria-checked={k === name}
                aria-label={k}
                title={`${k} ${v}`}
                className={`swatch${k === name ? " is-on" : ""}`}
                style={{ background: v }}
                onClick={() => onChange(k)}
              />
            ))}
          </div>
        </div>
      );
    }
    case "choice": {
      // colour choices (earth colours, loud pairs) show as swatches: the ground, with "Aa" in the pair's ink
      if (c.options.every((o) => o.swatch)) {
        const colours: Record<string, string> = { ...brand.palette, ...brand.loud.colours };
        const on = c.options.find((o) => o.value === value);
        return (
          <div className="field">
            <span className="field-label">
              {c.label}
              <span className="field-value">{on?.label}</span>
            </span>
            <div className="swatches pairs" role="radiogroup" aria-label={c.label}>
              {c.options.map((o) => (
                <button
                  key={o.value}
                  role="radio"
                  aria-checked={o.value === value}
                  aria-label={o.label}
                  title={o.label}
                  className={`swatch${o.value === value ? " is-on" : ""}`}
                  style={{ background: colours[o.swatch!.ground], color: o.swatch!.ink ? colours[o.swatch!.ink] : undefined }}
                  onClick={() => onChange(o.value)}
                >
                  {o.swatch!.ink && <span aria-hidden>Aa</span>}
                </button>
              ))}
            </div>
          </div>
        );
      }
      return (
        <div className="field">
          <span className="field-label">{c.label}</span>
          <div className="seg full">
            {c.options.map((o) => (
              <button key={o.value} className={o.value === value ? "is-on" : ""} onClick={() => onChange(o.value)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>
      );
    }
    case "image": {
      const url = resolveImage(value as string);
      return (
        <div className="field">
          <span className="field-label">{c.label}</span>
          <div className="photo-field">
            <button
              className={url ? "photo-tile" : "photo-tile is-empty"}
              aria-label={url ? `Replace ${c.label.toLowerCase()}` : `Choose ${c.label.toLowerCase()}`}
              style={{ backgroundImage: url ? `url("${url}")` : undefined }}
              onClick={() => onPickImage({ listKey: c.key })}
            >
              <span className="photo-tile-action">
                {!url && <svg viewBox="0 0 16 16" aria-hidden><path d="M8 3v10M3 8h10" /></svg>}
                {url ? "Replace" : "Choose photo"}
              </span>
            </button>
            {url && (
              <button className="photo-remove" aria-label={`Remove ${c.label.toLowerCase()}`} title="Remove" onClick={() => onChange("")}>
                <svg viewBox="0 0 16 16" aria-hidden><path d="m4 4 8 8m0-8-8 8" /></svg>
              </button>
            )}
          </div>
          {c.hint && <p className="hint">{c.hint}</p>}
        </div>
      );
    }
    case "date":
      return (
        <label className="field">
          <span className="field-label">{c.label}</span>
          <input className="input" type="date" value={(value as string) ?? ""} onChange={(e) => e.target.value && onChange(e.target.value)} />
        </label>
      );
    case "service":
      return <ServiceField label={c.label} value={(value as string) ?? ""} onChange={onChange} />;
    case "typeStyle":
      return (
        <label className="field">
          <span className="field-label">{c.label}</span>
          <select className="input" value={(value as string) ?? "display"} onChange={(e) => onChange(e.target.value)}>
            {Object.entries(brand.type).map(([k, t]) => (
              <option key={k} value={k}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      );
    case "entrance": {
      const e = (value as EntranceValue) ?? { kind: "cut", spring: springPreset("card") };
      return (
        <div className="field">
          <span className="field-label">{c.label}</span>
          <div className="seg full" role="radiogroup" aria-label={c.label}>
            {ENTRANCE_KINDS.map((k) => (
              <button key={k} role="radio" aria-checked={e.kind === k} className={e.kind === k ? "is-on" : ""} onClick={() => onChange({ ...e, kind: k })}>
                {ENTRANCE_LABELS[k]}
              </button>
            ))}
          </div>
          {e.kind !== "cut" && (
            <SpringField
              control={{ key: `${c.key}.spring`, type: "spring", label: "Spring", group: c.group }}
              value={e.spring}
              onChange={(spring) => onChange({ ...e, spring })}
            />
          )}
          {c.hint && <p className="hint">{c.hint}</p>}
        </div>
      );
    }
    case "spring":
      return <SpringField control={c} value={value as SpringValue} onChange={onChange} />;
    case "list":
      return <ListField control={c} items={(value as ListItem[]) ?? []} onChange={onChange} onPickImage={onPickImage} />;
    default:
      return null;
  }
}

function ListField({
  control: c,
  items,
  onChange,
  onPickImage,
}: {
  control: Extract<Control, { type: "list" }>;
  items: ListItem[];
  onChange: (v: unknown) => void;
  onPickImage: (target: PhotoTarget) => void;
}) {
  const [drag, setDrag] = useState<number | null>(null);
  // Rows only become draggable while the grip is held, so dragging inside a text field selects text.
  const [armed, setArmed] = useState<number | null>(null);
  const texts = c.item.filter((i) => i.type === "text");
  const imageKey = c.item.find((i) => i.type === "image")?.key;
  const colourKey = c.item.find((i) => i.type === "colour")?.key;
  const pairItem = c.item.find((i) => i.type === "pair");
  const pairOptions = pairItem?.options ?? [];
  // an item with no pair of its own takes its turn; the last one takes the closing pair
  const turnOf = (i: number) => (pairItem?.last && i === items.length - 1 ? pairItem.last : pairOptions[i % (pairItem?.turns || pairOptions.length || 1)]?.value);
  const swatchOf = (value: string) => pairOptions.find((o) => o.value === value)?.swatch;
  const shade = (name?: string) => (name ? ((brand.palette as Record<string, string>)[name] ?? (brand.loud.colours as Record<string, string>)[name]) : undefined);
  const name = (it: ListItem, i: number) => (texts.length ? it[texts[texts.length - 1].key] : "") || `item ${i + 1}`;
  const patch = (i: number, key: string, v: string) => onChange(items.map((it, j) => (j === i ? { ...it, [key]: v } : it)));
  const move = (from: number, to: number) => {
    const next = [...items];
    const [it] = next.splice(from, 1);
    next.splice(to, 0, it);
    onChange(next);
  };
  const blank = (): ListItem => {
    const last = items[items.length - 1] ?? ({} as ListItem);
    const item: ListItem = { _key: crypto.randomUUID().slice(0, 8) };
    for (const f of c.item) item[f.key] = f.type === "text" ? (f === texts[texts.length - 1] ? "Something new" : "") : (f.type === "pair" ? "" : (last[f.key] ?? (f.type === "colour" ? "cream" : "")));
    return item;
  };

  return (
    <div className="field">
      <span className="field-label">
        {c.label}
        <span className="field-value">
          {items.length} / {c.max}
        </span>
      </span>
      <p className="hint">Drag to reorder{imageKey ? " · click a photo to change it" : ""}</p>
      <ol className="list">
        {items.map((it, i) => (
          <li
            key={it._key}
            className={`list-row${drag === i ? " is-dragging" : ""}`}
            draggable={armed === i}
            onDragStart={() => setDrag(i)}
            onDragEnd={() => {
              setDrag(null);
              setArmed(null);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              if (drag !== null && drag !== i) {
                move(drag, i);
                setDrag(i);
              }
            }}
          >
            <span className="grip" aria-hidden onPointerDown={() => setArmed(i)} onPointerUp={() => setArmed(null)}>
              ⋮⋮
            </span>
            <span className="list-index">{i + 1}</span>
            {imageKey && (
              <button
                className="thumb"
                aria-label={`Change photo for ${name(it, i)}`}
                style={{ backgroundImage: resolveImage(it[imageKey]) ? `url("${resolveImage(it[imageKey])}")` : undefined }}
                onClick={() => onPickImage({ listKey: c.key, itemKey: it._key, imageKey })}
              />
            )}
            {colourKey && (
              <label className="colour-pick" title={it[colourKey]}>
                <i className="chip" style={{ background: (brand.palette as Record<string, string>)[it[colourKey]] }} />
                <select aria-label={`Card colour for ${name(it, i)}`} value={it[colourKey]} onChange={(e) => patch(i, colourKey, e.target.value)}>
                  {Object.keys(brand.palette).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {pairItem && (
              <label className="colour-pick pair-pick" title={pairOptions.find((o) => o.value === (it[pairItem.key] || turnOf(i)))?.label}>
                <i className="chip" style={{ background: shade(swatchOf(it[pairItem.key] || turnOf(i))?.ground), color: shade(swatchOf(it[pairItem.key] || turnOf(i))?.ink) }}>
                  Aa
                </i>
                <select aria-label={`${pairItem.label} for ${name(it, i)}`} value={it[pairItem.key] ?? ""} onChange={(e) => patch(i, pairItem.key, e.target.value)}>
                  <option value="">Takes its turn</option>
                  {pairOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <span className="list-fields">
              {texts.map((t, ti) => (
                <input
                  key={t.key}
                  className={`input input-inline${ti < texts.length - 1 ? " input-small" : ""}`}
                  placeholder={t.label}
                  aria-label={t.label}
                  value={it[t.key] ?? ""}
                  onChange={(e) => patch(i, t.key, e.target.value)}
                />
              ))}
            </span>
            <button
              className="icon-btn subtle"
              aria-label="Remove"
              disabled={items.length <= 1}
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              <svg viewBox="0 0 16 16"><path d="m4 4 8 8M12 4l-8 8" /></svg>
            </button>
          </li>
        ))}
      </ol>
      <button className="btn ghost full" disabled={items.length >= c.max} onClick={() => onChange([...items, blank()])}>
        + Add {c.label.toLowerCase().replace(/s$/, "")}
      </button>
    </div>
  );
}

export function SpringField({ control: c, value, onChange }: { control: Extract<Control, { type: "spring" }>; value: SpringValue; onChange: (v: unknown) => void }) {
  const [editing, setEditing] = useState(false);
  const spring = value ?? springPreset("card");
  const { seconds, capped } = springSettling(spring);
  return (
    <div className="field">
      <span className="field-label">
        {c.label}
        <span className="field-value">{capped ? `settles after ${seconds} s` : `settles in ${seconds.toFixed(2)} s`}</span>
      </span>
      <div className="spring-row">
        <select
          className="input"
          aria-label={c.label}
          value={spring.preset ?? "custom"}
          onChange={(e) => e.target.value !== "custom" && onChange(springPreset(e.target.value))}
        >
          {Object.entries(brand.springs).map(([k, p]) => (
            <option key={k} value={k}>
              {p.label}
            </option>
          ))}
          <option value="custom" disabled>
            Custom
          </option>
        </select>
        <button className="icon-btn" aria-label={`Edit ${c.label.toLowerCase()}`} title="Edit spring" onClick={() => setEditing(true)}>
          <svg viewBox="0 0 16 16"><path d="M2 13c3 0 3-10 6-10 2 0 2 4 3.5 4S13 5 14 5" /></svg>
        </button>
      </div>
      {c.hint && <p className="hint">{c.hint}</p>}
      {editing && (
        <SpringEditor
          value={spring}
          onClose={() => setEditing(false)}
          onUse={(v) => {
            onChange(v);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

/** A service from the site, chosen from the same list as the request form. */
function ServiceField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const services = useSiteServicesList();
  const options = services ?? (value ? [value] : []);
  const missing = !!services && !!value && !services.includes(value);
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <select className="input" value={value} disabled={!services} onChange={(e) => onChange(e.target.value)}>
        {missing && <option value={value}>{value} (not on the site)</option>}
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
      {missing && <span className="hint">This service isn’t on the site any more. Choose one that is.</span>}
    </label>
  );
}
