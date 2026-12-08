// "Card journey" in code, moving by the motion signature (docs/augments/motion-signature/motion-signature.md):
// a staggered wall of request cards, worked from the top down so the cards rise into view. On each featured
// card the camera never stops: it drifts towards the next card and pushes in a little while the request rises in.
// Then two steps: it pulls back, and glides to the next card, landing still drifting. Each request stays once
// it's in. The last stop glides back to the first, so it loops. Layout numbers are from the Cavalry film.
import brand from "../../brand.json";
import { colour, drawCover, entrance, fontCss, noBounce, formatSize, withEntrance, type BaseData, type Control, type Ctx2D, type EntranceValue, type Template } from "../../engine";
import spec from "./template.json";

export interface Stop {
  _key: string;
  label: string;
  request: string;
  image: string;
}

export interface FillCard {
  _key: string;
  request: string;
  colour: string;
  /** Optional: a photo makes it a photo card (pill + label), like the stops. */
  image?: string;
  label?: string;
}

export interface CardJourneyData extends BaseData {
  stops: Stop[];
  fill: FillCard[];
  /** How long the camera spends on each featured card, drifting towards the next. */
  holdSeconds: number;
  /** The glide from one card to the next. */
  glideSeconds: number;
  /** Brand type style for the requests and labels. */
  typeStyle: string;
  /** How the featured card's request pill comes in when the camera arrives. */
  pillEntrance: EntranceValue;
  zoomIn: number;
  zoomOut: number;
  colours: { background: string };
  overlayOpacity: number;
}

const withKeys = <T extends object>(list: T[], prefix: string) => list.map((x, i) => ({ _key: `${prefix}${i + 1}`, ...x }));
const defaults = {
  ...spec.defaults,
  stops: withKeys(spec.defaults.stops, "stop"),
  fill: withKeys(spec.defaults.fill, "fill"),
} as CardJourneyData;

// ---- the wall (Cavalry units, y down here) ----
const COL_X = [-2310, -1650, -990, -330, 330, 990, 1650, 2310];
const ROWS_A = [-1695, -865, -35, 795, 1625]; // columns 0, 2, 4, 6 (flipped from Cavalry's y-up)
const ROWS_B = [-1625, -795, 35, 865, 1695]; // columns 1, 3, 5, 7
const CARD_W = 500;
const CARD_H = 680;
const RADIUS = 12;

type Slot = { x: number; y: number };
type Vec = [number, number];
const SLOTS: Slot[] = COL_X.flatMap((x, c) => (c % 2 ? ROWS_B : ROWS_A).map((y) => ({ x, y })));
const slotIndex = (x: number, y: number) => SLOTS.findIndex((s) => s.x === x && s.y === y);
// Where the camera stops, in order: top of the wall to the bottom, so each glide brings the cards up into view.
const STOP_SLOTS = [slotIndex(1650, -1695), slotIndex(-1650, -795), slotIndex(-330, 35), slotIndex(1650, 795), slotIndex(-990, 1625), slotIndex(990, 865)];

const frames = (s: number, fps: number) => Math.max(1, Math.round(s * fps));

/** Cubic Hermite: from p0 to p1 over u = 0 → 1, leaving at slope m0 and arriving at slope m1 (per unit u). */
const hermite = (p0: number, p1: number, m0: number, m1: number, u: number) => {
  const u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * m1;
};

/** The camera's drift while it's on a card: a share of the frame's short side per second (brand.json). */
const DRIFT_PER_SECOND = brand.signature.cameraDriftPerSecond;
/** How much the camera pushes in while it drifts on a card: it lands at 91.5% of the zoom and creeps up to it. */
const CREEP = 0.915;
const PULL_BACK = 0.64; // seconds
const PULL_GAP = 0.08; // seconds between the pull-back finishing and the glide starting

function timing(d: CardJourneyData) {
  const hold = frames(d.holdSeconds, d.fps);
  const move = frames(d.glideSeconds, d.fps);
  return { hold, move, seg: hold + move };
}

function stopCount(d: CardJourneyData) {
  return Math.max(1, Math.min(d.stops.length, STOP_SLOTS.length));
}

/** Camera at a frame: centre in wall units, and zoom. */
function camera(frame: number, d: CardJourneyData) {
  const { hold, move, seg } = timing(d);
  const n = stopCount(d);
  const i = Math.floor(frame / seg) % n;
  const local = frame % seg;
  const centre = (k: number): Vec => {
    const s = SLOTS[STOP_SLOTS[((k % n) + n) % n]];
    return [s.x, s.y];
  };
  // each card's drift points at the next card (straight down the wall if there's only one)
  const dirAt = (k: number): Vec => {
    const a = centre(k), b = centre(k + 1);
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy);
    return l ? [dx / l, dy / l] : [0, 1];
  };
  const speed = (DRIFT_PER_SECOND * 1080) / d.zoomIn / d.fps; // wall units per frame
  const half = (speed * hold) / 2;
  const enter = (k: number): Vec => { const c = centre(k), v = dirAt(k); return [c[0] - v[0] * half, c[1] - v[1] * half]; };
  const leave = (k: number): Vec => { const c = centre(k), v = dirAt(k); return [c[0] + v[0] * half, c[1] + v[1] * half]; };

  let x: number, y: number;
  if (local <= hold) {
    const e = enter(i), v = dirAt(i);
    x = e[0] + v[0] * speed * local;
    y = e[1] + v[1] * speed * local;
  } else {
    // the glide picks up from the drift and lands on the next card already drifting
    const u = (local - hold) / move;
    const a = leave(i), b = enter(i + 1), va = dirAt(i), vb = dirAt(i + 1);
    x = hermite(a[0], b[0], va[0] * speed * move, vb[0] * speed * move, u);
    y = hermite(a[1], b[1], va[1] * speed * move, vb[1] * speed * move, u);
  }

  // zoom: creeps in through the drift, pulls back (step one), stays wide for the first part of the glide, then
  // settles in on the next card (step two), arriving at the creep's speed so it carries straight on
  const zIn = d.zoomIn, zOut = d.zoomOut;
  const pull = frames(PULL_BACK, d.fps);
  const creepEnd = Math.max(0, hold - pull - frames(PULL_GAP, d.fps));
  const zLand = creepEnd > 0 ? zIn * CREEP : zIn;
  const slope = creepEnd > 0 ? (zIn - zLand) / creepEnd : 0; // zoom per frame
  const settleStart = hold + Math.round(move * 0.4);
  let zoom: number;
  if (local <= creepEnd) zoom = zLand + slope * local;
  else if (local <= creepEnd + pull) zoom = hermite(zIn, zOut, slope * pull, 0, (local - creepEnd) / pull);
  else if (local <= settleStart) zoom = zOut;
  else zoom = hermite(zOut, zLand, 0, slope * (seg - settleStart), (local - settleStart) / (seg - settleStart));
  return { x, y, zoom };
}
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function roundRect(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wrap(ctx: Ctx2D, text: string, max: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function textBlock(ctx: Ctx2D, text: string, cx: number, cy: number, max: number, size: number, leading: number, style = "display") {
  ctx.font = fontCss(style, size);
  const lines = wrap(ctx, text, max);
  const top = cy - ((lines.length - 1) * size * leading) / 2;
  lines.forEach((l, i) => ctx.fillText(l, cx, top + i * size * leading));
}

const quote = (s: string) => `“${s.replace(/^[“"]|[”"]$/g, "")}”`;

export const cardJourney: Template<CardJourneyData> = {
  id: spec.id,
  name: spec.name,
  description: spec.description,
  group: spec.group,
  summary: spec.summary,
  nameFrom: spec.nameFrom,
  kind: "Camera · wall of cards",
  defaults,
  controls: spec.controls as Control[],

  frames(d) {
    return stopCount(d) * timing(d).seg;
  },

  images(d) {
    return [...d.stops.map((s) => s.image), ...d.fill.map((f) => f.image ?? "")].filter(Boolean);
  },

  segments(d) {
    const { seg } = timing(d);
    return d.stops.slice(0, STOP_SLOTS.length).map((s, i) => ({ start: i * seg, end: (i + 1) * seg, label: s.label || s.request }));
  },

  draw(ctx, rawFrame, d, env) {
    const total = this.frames(d);
    const frame = ((Math.floor(rawFrame) % total) + total) % total;
    const [W, H] = formatSize(d.format);
    const k = Math.min(W, H) / 1080;
    const cam = camera(frame, d);
    const s = cam.zoom * k;

    ctx.save();
    ctx.fillStyle = colour(d.colours.background);
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2);
    ctx.scale(s, s);
    ctx.translate(-cam.x, -cam.y);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Visible area in wall units, for skipping off-screen cards.
    const halfW = W / 2 / s + CARD_W;
    const halfH = H / 2 / s + CARD_H;

    // The stop the camera is on, and how long since it arrived (for the pill's entrance). A featured card's
    // request rises in as the camera reaches it and stays; cards still to come don't show theirs yet.
    const { seg } = timing(d);
    const nStops = stopCount(d);
    const current = Math.floor(frame / seg) % nStops;
    const sinceArrival = (frame % seg) / d.fps;

    const stopAt = new Map<number, Stop>();
    const stopOrder = new Map<number, number>();
    d.stops.slice(0, STOP_SLOTS.length).forEach((st, i) => {
      stopAt.set(STOP_SLOTS[i], st);
      stopOrder.set(STOP_SLOTS[i], i);
    });
    let fillIndex = 0;

    SLOTS.forEach((slot, si) => {
      const stop = stopAt.get(si);
      const fill = stop ? null : d.fill.length ? d.fill[fillIndex++ % d.fill.length] : null;
      if (Math.abs(slot.x - cam.x) > halfW || Math.abs(slot.y - cam.y) > halfH) return;
      const x = slot.x - CARD_W / 2;
      const y = slot.y - CARD_H / 2;

      const photoCard = stop ?? (fill?.image ? fill : null);
      if (photoCard) {
        ctx.save();
        roundRect(ctx, x, y, CARD_W, CARD_H, RADIUS);
        ctx.clip();
        ctx.fillStyle = "#646464";
        ctx.fillRect(x, y, CARD_W, CARD_H);
        const img = photoCard.image ? env.image(photoCard.image) : null;
        if (img) drawCover(ctx, img, x, y, CARD_W, CARD_H);
        ctx.globalAlpha = d.overlayOpacity / 100;
        ctx.fillStyle = colour("espresso");
        ctx.fillRect(x, y, CARD_W, CARD_H);
        ctx.restore();
        // request pill (the current stop's pill plays its entrance as the camera arrives)
        const pill = () => {
          roundRect(ctx, slot.x - 228, slot.y - 58, 456, 116, RADIUS);
          ctx.fillStyle = colour("cream");
          ctx.fill();
          ctx.fillStyle = colour("espresso");
          textBlock(ctx, quote(photoCard.request), slot.x, slot.y, 432, 31, 1.25, d.typeStyle);
        };
        const order = stop ? (stopOrder.get(si) ?? 0) : -1;
        if (stop && order === current) withEntrance(ctx, entrance({ ...d.pillEntrance, spring: noBounce(d.pillEntrance.spring) }, sinceArrival), { x: slot.x, y: slot.y, w: 456, h: 116 }, pill);
        else if (!stop || order < current) pill();
      } else if (fill) {
        const bg = colour(fill.colour);
        roundRect(ctx, x, y, CARD_W, CARD_H, RADIUS);
        ctx.fillStyle = bg;
        ctx.fill();
        ctx.fillStyle = luminance(bg) < 0.35 ? colour("cream") : colour("espresso");
        textBlock(ctx, quote(fill.request), slot.x, slot.y, 410, 48, 1.2, d.typeStyle);
      }
      // category label above the card
      const label = (stop ?? fill)?.label;
      if (label) {
        ctx.fillStyle = colour("cream");
        ctx.font = fontCss(d.typeStyle, 26);
        ctx.fillText(label, slot.x, y - 34);
      }
    });
    ctx.restore();
  },
};
