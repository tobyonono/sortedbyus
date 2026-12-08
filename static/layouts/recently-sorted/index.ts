// "Recently sorted": one tile of the loud grid. The photo sits in the sawtooth; the block is the pair's ground
// and holds the request in the client's words, who and where, and the service as a tag in the pair's ink.
// Figma: Augments → EX-OP Scaffold · quiet and loud → In use: a "Recently sorted" grid.
import { STORIES } from "../../../src/lib/stories";
import { drawPhoto, drawText, fontCss, hex, roundRect, sawBlock, who, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface RecentlySortedData extends StaticData {
  photo: string;
  ask: string;
  from: string;
  where: string;
  service: string;
  /** "ground/ink", both loud colour names. */
  pair: string;
}

const SERVICE: Record<string, string> = {
  Gifts: "Gifts & Celebrations", Shopping: "Shopping & Sourcing", Errands: "Errands & Admin",
  Events: "Events & Experiences", Travel: "Travel & Holidays", Home: "Home & Lifestyle",
};
/** The category a story leans on most (the later one on a tie), as its tile's tag. */
function serviceOf(help: [string, string][]) {
  const count = new Map<string, number>();
  for (const [, cat] of help) count.set(cat, (count.get(cat) ?? 0) + 1);
  let best = help[0][1];
  for (const [, cat] of help) if (count.get(cat)! >= count.get(best)!) best = cat;
  return SERVICE[best] ?? best;
}

export const recentlySorted: Layout<RecentlySortedData> = {
  ...(spec as unknown as Pick<Layout<RecentlySortedData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  // the map's stories (src/lib/stories.ts); real posts use real requests, with permission
  presets: STORIES.map((s) => ({ label: `${who(s.from, s.where)}: ${s.ask}`, data: { from: s.from, where: s.where, ask: `“${s.ask}.”`, service: serviceOf(s.help) } })),
  pages: () => ["Tile"],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: () => [],

  draw(ctx, _page, d, env) {
    const { width: W, height: H } = env;
    const s = W / 552;
    const sy = H / 660;
    const [ground, ink] = d.pair.split("/");
    ctx.fillStyle = hex(ground);
    ctx.fillRect(0, 0, W, H);
    drawPhoto(ctx, d.photo, 0, 0, W, 397 * sy, env);
    ctx.fillStyle = hex(ground);
    ctx.fill(sawBlock(0, 330 * sy, W, H - 330 * sy, 59 * s, 10 * s));

    drawText(ctx, d.ask, { x: 40 * s, y: 417 * sy, w: 472 * s, px: 30 * s, lh: 1.18, colour: ink, maxH: 158 * sy });
    const row = 592 * sy;
    drawText(ctx, who(d.from, d.where), { x: 40 * s, y: row + 2 * s, w: 260 * s, px: 18 * s, style: "bodyMedium", lh: 1.2, colour: ink });
    // the tag: the ink fills it and its words take the ground (EX-OP rule 3)
    if (d.service.trim()) {
      ctx.font = fontCss("bodyMedium", 15 * s);
      const tw = ctx.measureText(d.service).width;
      const tag = { w: tw + 20 * s, h: 27 * s };
      const x = W - 40 * s - tag.w;
      ctx.fillStyle = hex(ink);
      ctx.fill(roundRect(x, row, tag.w, tag.h, 2 * s));
      ctx.fillStyle = hex(ground);
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillText(d.service, x + 10 * s, row + tag.h / 2 + 1 * s);
    }
  },
};
