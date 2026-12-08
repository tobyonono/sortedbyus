// "Delivered": a delivery photo the client agreed to share, the sawtooth at the foot holding what we did.
// Figma: Augments → Grid (off-site) · social templates → "Story · Delivered".
import { drawGuides, drawMark, drawPhoto, drawText, fillBlock, groundTextures, keepClear, sawBlock, type Ground, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface DeliveredData extends StaticData, Ground {
  photo: string;
  label: string;
  text: string;
  colour: string;
}

export const delivered: Layout<DeliveredData> = {
  ...(spec as unknown as Pick<Layout<DeliveredData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  pages: () => ["Story"],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: (d) => groundTextures(d, d.colour),

  draw(ctx, _page, d, env) {
    const { width: W, height: H } = env;
    const k = W / 1080;
    const story = H / W > 1.7;
    const clear = keepClear(env);
    drawPhoto(ctx, d.photo, 0, 0, W, H, env);
    const top = story ? 1020 * k : H - 633 * k;
    fillBlock(ctx, sawBlock(0, top, W, H - top, 172 * k, 20 * k), d.colour, d, env);
    drawText(ctx, d.label, { x: 96 * k, y: top + 228 * k, w: 888 * k, px: 34 * k, style: "bodyMedium", lh: 1.2, colour: "espresso" });
    const y = top + 285 * k;
    drawText(ctx, d.text, { x: 96 * k, y, w: 888 * k, px: 58 * k, lh: 1.15, colour: "espresso", maxH: H - clear.bottom - y });
    drawMark(ctx, 96 * k, story ? clear.top + 80 * k : 96 * k, 64 * k, "apricot");
    drawGuides(ctx, env);
  },
};
