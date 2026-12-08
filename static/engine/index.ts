// Static engine: the Layout contract every still follows, and the brand's drawing parts (cuts, the mark, the
// lockup, type, painted grounds). A layout draws one page onto a 2D canvas, so the same code drives the
// preview, the page strip and the PNG export. Colours, type styles and controls come from the motion
// engine (motion/brand.json), so both studios share one set of tokens. No framework code in here.
import { brand, drawCover, fontCss, wrapLines, type Control, type Ctx2D } from "../../motion/engine";
import { BY_US, LETTERS } from "../../src/components/ui/wordmarkPaths";
import { paintTexture } from "./texture";

export { drawCover, fontCss, wrapLines };
export type { Control, Ctx2D };

/** Output sizes in pixels. Posts and stories follow the Grid (Figma, Augments); pocket is 105 × 148 mm at 300 dpi. */
export const SIZES = {
  portrait: { label: "4:5", size: [1080, 1350], note: "Instagram post" },
  square: { label: "1:1", size: [1080, 1080], note: "Square post" },
  story: { label: "9:16", size: [1080, 1920], note: "Story" },
  pocket: { label: "Pocket", size: [1240, 1748], note: "105 × 148 mm print" },
} as const;
export type StaticFormat = keyof typeof SIZES;
export const sizeOf = (f: StaticFormat): [number, number] => [SIZES[f].size[0], SIZES[f].size[1]];

export interface StaticData {
  format: StaticFormat;
  [key: string]: unknown;
}

export interface StaticEnv {
  width: number;
  height: number;
  /** Loaded image for a photo value, or null while it loads. */
  image: (src: string) => CanvasImageSource | null;
  /** The painted ground for a colour and seed, or null while it's being painted. */
  texture: (colour: string, seed: number) => CanvasImageSource | null;
  /** Show the keep-clear guides (stories). Never on in an export. */
  guides?: boolean;
}

export interface Layout<D extends StaticData = StaticData> {
  id: string;
  name: string;
  description: string;
  /** What it is for: the picker and the library filter by this. */
  group?: string;
  /** One line for the picker card. */
  summary?: string;
  /** The copy fields a new piece is named from, until someone names it. */
  nameFrom?: string[];
  formats: StaticFormat[];
  defaults: D;
  controls: Control[];
  /** Ready-made content from the repo (the map's stories, approved lines): picking one fills these fields. */
  presets?: { label: string; data: Partial<D> }[];
  /** One label per page: a single post has one, a carousel has several. */
  pages(data: D): string[];
  /** Photo values the layout will draw, so they can be loaded before export. */
  images(data: D): string[];
  /** Painted grounds the layout will draw, so they can be painted before export. */
  textures(data: D): { colour: string; seed: number }[];
  draw(ctx: Ctx2D, page: number, data: D, env: StaticEnv): void;
}

// ---------- colour ----------

/** #3a2c20: the map's request card ground (espresso lifted a little), as in the Grid's request post. */
const COLOURS: Record<string, string> = { ...brand.palette, ...brand.loud.colours, card: "#3a2c20" };

/** A brand colour by name: the palette, the loud colours (off-site pieces only) or the request card ground. */
export const hex = (name: string) => COLOURS[name] ?? COLOURS.espresso;

/** Loud pairs for word slides, in the order they take turns (EX-OP: one pair per slide, espresso and amber lead). */
export const LOUD_TURNS = [
  { ground: "amber", ink: "espresso" },
  { ground: "mint", ink: "deepMoss" },
  { ground: "night", ink: "sky" },
  { ground: "plum", ink: "pink" },
  { ground: "oxblood", ink: "coral" },
  { ground: "deepMoss", ink: "chartreuse" },
];
export const LOUD_LEAD = { ground: "espresso", ink: "amber" };

const rgb = (h: string): [number, number, number] => [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16)) as [number, number, number];
const mix = (a: [number, number, number], b: [number, number, number], t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as [number, number, number];

// ---------- painted grounds ----------

type Painted = { picture?: CanvasImageSource; promise: Promise<void> };
const textures = new Map<string, Painted>();
const textureListeners = new Set<() => void>();
export function onTexture(fn: () => void) {
  textureListeners.add(fn);
  return () => void textureListeners.delete(fn);
}

type Job = { seed: number; light: [number, number, number]; dark: [number, number, number]; accent: [number, number, number]; width: number; height: number };
// Painting runs in a worker so the studio stays smooth; without one (an old browser) it runs here instead.
let worker: Worker | null | undefined;
let jobs = 0;
const waiting = new Map<number, (picture: CanvasImageSource) => void>();
function paint(job: Job): Promise<CanvasImageSource> {
  if (worker === undefined) {
    try {
      worker = new Worker(new URL("./texture.worker.ts", import.meta.url), { type: "module" });
      worker.onmessage = (e: MessageEvent<{ id: number; bitmap: ImageBitmap }>) => {
        waiting.get(e.data.id)?.(e.data.bitmap);
        waiting.delete(e.data.id);
      };
      // if the worker can't start, paint everything that was waiting on it here
      worker.onerror = () => {
        worker = null;
        for (const resolve of waiting.values()) resolve(null as never);
        waiting.clear();
      };
    } catch {
      worker = null;
    }
  }
  const here = () => new Promise<CanvasImageSource>((resolve) => setTimeout(() => resolve(paintTexture(job.seed, job.light, job.dark, job.accent, job.width, job.height)), 0));
  if (!worker) return here();
  const id = ++jobs;
  return new Promise<CanvasImageSource | null>((resolve) => {
    waiting.set(id, resolve);
    worker!.postMessage({ id, ...job });
  }).then((picture) => picture ?? here());
}

function texture(colour: string, seed: number, tall: boolean) {
  const key = `${colour}:${seed}:${tall ? "tall" : "post"}`;
  let entry = textures.get(key);
  if (!entry) {
    const light = rgb(hex(colour));
    // deeper shades of the same colour: espresso for most, near-black for espresso itself
    const shade = rgb(light[0] + light[1] + light[2] < 160 ? "#120b06" : hex("espresso"));
    // browns take a deep stroke and still read as one colour; the lighter earth colours need a much closer
    // shade, or the stroke turns into a dark mark behind the words
    const pale = light[0] + light[1] + light[2] > 330;
    const e: Painted = { promise: Promise.resolve() };
    e.promise = paint({ seed, light, dark: mix(light, shade, pale ? 0.16 : 0.5), accent: mix(light, shade, pale ? 0.3 : 0.85), width: 720, height: tall ? 1280 : 900 }).then((picture) => {
      e.picture = picture;
      textureListeners.forEach((l) => l());
    });
    textures.set(key, (entry = e));
  }
  return entry;
}
/** `env.texture` for a canvas of this shape. */
export const textureFor = (width: number, height: number) => (colour: string, seed: number) => texture(colour, seed, height / width > 1.5).picture ?? null;
/** Paint these grounds if they aren't already, and wait for them. */
export const prepareTextures = (list: { colour: string; seed: number }[], width: number, height: number) =>
  Promise.all(list.map((t) => texture(t.colour, t.seed, height / width > 1.5).promise));

/** The ground choice every layout with a colour block carries. */
export interface Ground {
  ground: "flat" | "textured";
  textureSeed: number;
}
export const groundTextures = (d: Ground, colour: string) => (d.ground === "textured" ? [{ colour, seed: d.textureSeed }] : []);

/** Fill a shape with a colour, flat or painted. The painting covers the whole canvas and the shape clips it. */
export function fillBlock(ctx: Ctx2D, shape: Path2D, colour: string, d: Ground, env: StaticEnv) {
  ctx.fillStyle = hex(colour);
  ctx.fill(shape);
  const tex = d.ground === "textured" ? env.texture(colour, d.textureSeed) : null;
  if (!tex) return;
  ctx.save();
  ctx.clip(shape);
  drawCover(ctx, tex, 0, 0, env.width, env.height);
  ctx.restore();
}

// ---------- the cuts (docs/identity-system.md, "Which cut, which colour, where") ----------

/** The hero's pointed block: the edge slants out to a rounded point at mid-height and back. From the left, or mirrored. */
export function pointedBlock(W: number, H: number, side: "left" | "right" = "left") {
  const k = W / 1080;
  const base = 478 * k;
  const depth = H * (150 / 1350);
  const r = 50 * (H / 1350);
  const mid = H / 2;
  const x = base + depth * (1 - r / mid);
  const X = (v: number) => (side === "left" ? v : W - v);
  const p = new Path2D();
  p.moveTo(X(0), 0);
  p.lineTo(X(base), 0);
  p.lineTo(X(x), mid - r);
  p.bezierCurveTo(X(x + 8 * k), mid - r / 3, X(x + 8 * k), mid + r / 3, X(x), mid + r);
  p.lineTo(X(base), H);
  p.lineTo(X(0), H);
  p.closePath();
  return p;
}
export const pointedBase = (W: number) => 478 * (W / 1080);

/** The soft sawtooth: two teeth rising left to right along the top of a block. `rise` is each tooth's height, `r` the soft corner. */
export function sawBlock(x: number, y: number, w: number, h: number, rise: number, r: number) {
  const half = w / 2;
  const dy = rise * (r / half);
  const p = new Path2D();
  p.moveTo(x, y + rise);
  p.lineTo(x + half - r, y + dy);
  p.bezierCurveTo(x + half - r / 3, y + dy / 3, x + half, y + r / 3, x + half, y + r);
  p.lineTo(x + half, y + rise - r);
  p.bezierCurveTo(x + half, y + rise - r / 3, x + half + r / 3, y + rise - dy / 3, x + half + r, y + rise - dy);
  p.lineTo(x + w, y);
  p.lineTo(x + w, y + h);
  p.lineTo(x, y + h);
  p.closePath();
  return p;
}

/** The banners' angled block across the foot: its top edge drops from left to right. */
export function angledBlock(W: number, H: number, top: number, drop: number) {
  const p = new Path2D();
  p.moveTo(0, top);
  p.lineTo(W, top + drop);
  p.lineTo(W, H);
  p.lineTo(0, H);
  p.closePath();
  return p;
}

export function roundRect(x: number, y: number, w: number, h: number, r: number) {
  const p = new Path2D();
  p.roundRect(x, y, w, h, r);
  return p;
}

// ---------- photo, type, logo ----------

/** A photo filling a box (cover). While it loads, or with none chosen, the box is the umber ground. */
export function drawPhoto(ctx: Ctx2D, src: string, x: number, y: number, w: number, h: number, env: StaticEnv) {
  ctx.fillStyle = hex("muted");
  ctx.fillRect(x, y, w, h);
  const img = src ? env.image(src) : null;
  if (!img) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  drawCover(ctx, img, x, y, w, h);
  ctx.restore();
}

export interface TextOptions {
  x: number;
  /** Top of the first line's box. */
  y: number;
  w: number;
  px: number;
  /** A brand type style: display (Herbik), body or bodyMedium (Turnery). */
  style?: string;
  /** Line height as a multiple of the size. */
  lh?: number;
  colour: string;
  align?: "left" | "right" | "center";
  alpha?: number;
  /** Shrink the type (to 60% at most) until it fits this height. */
  maxH?: number;
}

/** Set text in a box, wrapping at its width (line breaks in the text are kept). Returns the y just under it. */
export function drawText(ctx: Ctx2D, text: string, o: TextOptions): number {
  const style = o.style ?? "display";
  const lh = o.lh ?? 1.15;
  let px = o.px;
  let lines: string[] = [];
  for (;;) {
    ctx.font = fontCss(style, px);
    lines = text.split("\n").flatMap((part) => (part.trim() ? wrapLines(ctx, part, o.w) : [""]));
    if (!o.maxH || lines.length * px * lh <= o.maxH || px <= o.px * 0.6) break;
    px *= 0.96;
  }
  ctx.save();
  ctx.fillStyle = hex(o.colour);
  ctx.globalAlpha = o.alpha ?? 1;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = o.align ?? "left";
  const x = o.align === "right" ? o.x + o.w : o.align === "center" ? o.x + o.w / 2 : o.x;
  // the baseline sits where Figma puts it: the line box centred on the type's ascent and descent
  lines.forEach((line, i) => ctx.fillText(line, x, o.y + i * px * lh + (px * lh) / 2 + px * 0.34));
  ctx.restore();
  return o.y + lines.length * px * lh;
}

export function textWidth(ctx: Ctx2D, text: string, px: number, style = "display") {
  ctx.font = fontCss(style, px);
  return ctx.measureText(text).width;
}

const CHANNEL = "M-2 9H22.37A5.035 4 0 0 1 22.37 17H14.315A5.035 4 0 0 0 14.315 25H36";

function ball(ctx: Ctx2D) {
  // 34-unit ball with its backwards-S channel cut out (as Wordmark.tsx): an even-odd fill of the ball and the
  // channel's outline would leave seams, so the channel is knocked out of the ball on its own layer
  const size = 136;
  const layer = document.createElement("canvas");
  layer.width = layer.height = size;
  const l = layer.getContext("2d")!;
  l.scale(size / 34, size / 34);
  l.fillStyle = ctx.fillStyle;
  l.beginPath();
  l.arc(17, 17, 17, 0, Math.PI * 2);
  l.fill();
  l.globalCompositeOperation = "destination-out";
  l.lineWidth = 4;
  l.stroke(new Path2D(CHANNEL));
  ctx.drawImage(layer, 0, 0, 34, 34);
}

/** The circle mark alone (where the full name is in the caption or the profile). */
export function drawMark(ctx: Ctx2D, x: number, y: number, size: number, colour: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 34, size / 34);
  ctx.fillStyle = hex(colour);
  ball(ctx);
  ctx.restore();
}

/** Lockup C: the mark, "Sorted" and "by Us" raised to superscript. 221.42 × 34 units; `height` is the mark's. */
export function drawLockup(ctx: Ctx2D, x: number, y: number, height: number, colour: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(height / 34, height / 34);
  ctx.fillStyle = hex(colour);
  ball(ctx);
  ctx.scale(0.244604, 0.244604);
  ctx.translate(0, -21.7158);
  for (const l of LETTERS) ctx.fill(new Path2D(l.d));
  ctx.translate(163, -20.035);
  ctx.scale(0.8, 0.8);
  for (const d of BY_US) ctx.fill(new Path2D(d));
  ctx.restore();
}
export const lockupWidth = (height: number) => (221.42 / 34) * height;

/** Where words must stay out of, top and bottom: Instagram's own buttons on a story, the margin elsewhere. */
export function keepClear(env: StaticEnv) {
  const story = env.height / env.width > 1.7;
  const m = 96 * (env.width / 1080);
  return story ? { top: 250, bottom: 340 } : { top: m, bottom: m };
}

/** The story guides (pink dashes, as in Figma): shown on the stage, never exported. */
export function drawGuides(ctx: Ctx2D, env: StaticEnv) {
  if (!env.guides || env.height / env.width <= 1.7) return;
  const { top, bottom } = keepClear(env);
  ctx.save();
  ctx.strokeStyle = "#e0467c";
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(1.5, 1.5, env.width - 3, top);
  ctx.strokeRect(1.5, env.height - bottom, env.width - 3, bottom - 1.5);
  ctx.restore();
}

/** "Tolu, London": who asked and from where, as the map's card shows it. */
export const who = (from: string, where: string) => [from, where].filter(Boolean).join(", ");
