// "Brand line": the hero's pointed umber block on a photo, a short brand line in apricot, the mark at the foot.
// Figma: Augments → Grid (off-site) · social templates → "Post · Brand line on a photo".
import { drawGuides, drawMark, drawPhoto, drawText, fillBlock, groundTextures, hex, keepClear, pointedBase, pointedBlock, type Ground, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface BrandLineData extends StaticData, Ground {
  photo: string;
  side: "left" | "right";
  tint: number;
  line1: string;
  line2: string;
}

export const brandLine: Layout<BrandLineData> = {
  ...(spec as unknown as Pick<Layout<BrandLineData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  // the approved short brand lines (docs/brand-voice.md)
  presets: [
    { label: "Consider it sorted.", data: { line1: "Consider", line2: "it sorted." } },
    { label: "Here or away, consider it sorted.", data: { line1: "Here or away,", line2: "consider it sorted." } },
    { label: "More life, less admin", data: { line1: "More life,", line2: "less admin" } },
  ],
  pages: () => ["Post"],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: (d) => groundTextures(d, "muted"),

  draw(ctx, _page, d, env) {
    const { width: W, height: H } = env;
    const k = W / 1080;
    drawPhoto(ctx, d.photo, 0, 0, W, H, env);
    ctx.fillStyle = hex("espresso");
    ctx.globalAlpha = d.tint / 100;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    // the hero's cut and colour, always umber
    fillBlock(ctx, pointedBlock(W, H, d.side), "muted", d, env);

    const clear = keepClear(env);
    const w = pointedBase(W) - 38 * k;
    const x = d.side === "left" ? 96 * k : W - 96 * k - w;
    const px = 96 * k;
    const lines = [d.line1, d.line2].filter((l) => l.trim());
    const middle = clear.top + (H - clear.top - clear.bottom) * 0.46;
    drawText(ctx, lines.join("\n"), { x, y: middle - (lines.length * px * 1.05) / 2, w, px, lh: 1.05, colour: "apricot", maxH: px * 1.05 * 2.2 });
    drawMark(ctx, x, H - clear.bottom - 64 * k, 64 * k, "apricot");
    drawGuides(ctx, env);
  },
};
