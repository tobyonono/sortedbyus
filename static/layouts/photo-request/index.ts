// "Photo and a request": the banners' angled cut in an earth colour across the foot of a photo, the request in espresso.
// Figma: Augments → Grid (off-site) · social templates → "Post · Photo and a line".
import { angledBlock, drawMark, drawPhoto, drawText, fillBlock, groundTextures, hex, type Ground, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface PhotoRequestData extends StaticData, Ground {
  photo: string;
  request: string;
  colour: string;
}

export const photoRequest: Layout<PhotoRequestData> = {
  ...(spec as unknown as Pick<Layout<PhotoRequestData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  // the approved request examples (docs/brand-voice.md)
  presets: [
    "Dinner for six on Saturday, somewhere we can hear each other",
    "A boat to Tarkwa Bay for six on Sunday",
    "Get Mum’s prescription to her in Surulere. I’m in Houston",
    "A birthday gift for my sister in Lagos, sent from London. She likes ceramics",
    "Coral beads to go with this outfit for a traditional wedding",
  ].map((request) => ({ label: request, data: { request } })),
  pages: () => ["Post"],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: (d) => groundTextures(d, d.colour),

  draw(ctx, _page, d, env) {
    const { width: W, height: H } = env;
    const k = W / 1080;
    ctx.fillStyle = hex(d.colour);
    ctx.fillRect(0, 0, W, H);
    drawPhoto(ctx, d.photo, 0, 0, W, H * (900 / 1350), env);
    fillBlock(ctx, angledBlock(W, H, H * (700 / 1350), 160 * k), d.colour, d, env);
    const y = H * (900 / 1350);
    drawText(ctx, d.request, { x: 96 * k, y, w: 888 * k, px: 64 * k, lh: 1.12, colour: "espresso", maxH: H - 96 * k - y });
    drawMark(ctx, W - 160 * k, 96 * k, 64 * k, "apricot");
  },
};
