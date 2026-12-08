// "Good to know": a carousel about one topic. A photo cover in the sawtooth with the words in the block, then
// slides that are all words, one paragraph set big on a flat colour, one loud pair each. Amber and espresso
// open and close it. Figma: Augments → Social · insight carousel.
import { drawMark, drawPhoto, drawText, fillBlock, groundTextures, hex, LOUD_LEAD, LOUD_TURNS, sawBlock, type Ground, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface GoodToKnowData extends StaticData, Ground {
  photo: string;
  series: string;
  number: string;
  topic: string;
  title1: string;
  title2: string;
  /** `pair` is "ground/ink", or empty for the slide to take its turn. */
  slides: { _key: string; text: string; pair?: string }[];
  signoff: string;
  action: string;
}

export const goodToKnow: Layout<GoodToKnowData> = {
  ...(spec as unknown as Pick<Layout<GoodToKnowData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  pages: (d) => ["Cover", ...d.slides.map((_, i) => `${i + 2}`)],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: (d) => groundTextures(d, "espresso"),

  draw(ctx, page, d, env) {
    const { width: W, height: H } = env;
    const k = W / 1080;
    const total = d.slides.length + 1;
    const number = `No. ${d.number}`;

    if (page === 0) {
      ctx.fillStyle = hex("espresso");
      ctx.fillRect(0, 0, W, H);
      drawPhoto(ctx, d.photo, 0, 0, W, 837 * k, env);
      fillBlock(ctx, sawBlock(0, 729 * k, W, H - 729 * k, 121 * k, 20 * k), "espresso", d, env);
      const row = { y: 906 * k, px: 26 * k, style: "body", lh: 1.2, colour: "amber" };
      drawText(ctx, d.series, { ...row, x: 96 * k, w: 420 * k });
      drawText(ctx, number, { ...row, x: 545 * k, w: 200 * k });
      drawText(ctx, d.topic, { ...row, x: 684 * k, w: 300 * k, align: "right" });
      drawText(ctx, [d.title1, d.title2].filter((l) => l.trim()).join("\n"), { x: 96 * k, y: 984 * k, w: 888 * k, px: 104 * k, lh: 1, colour: "amber", maxH: 260 * k });
      return;
    }

    const last = page === total - 1;
    // a slide's own pair if it has one; otherwise it takes its turn, and the last slide closes on the lead pair
    const [ground, ink] = (d.slides[page - 1]?.pair ?? "").split("/");
    const pair = ground && ink ? { ground, ink } : last ? LOUD_LEAD : LOUD_TURNS[(page - 1) % LOUD_TURNS.length];
    ctx.fillStyle = hex(pair.ground);
    ctx.fillRect(0, 0, W, H);
    drawText(ctx, d.slides[page - 1]?.text ?? "", { x: 96 * k, y: 88 * k, w: 888 * k, px: 58 * k, lh: 1.2, colour: pair.ink, maxH: (last ? 960 : 1040) * k });
    if (last) {
      drawText(ctx, d.signoff, { x: 96 * k, y: 1108 * k, w: 780 * k, px: 60 * k, lh: 1.2, colour: pair.ink });
      drawText(ctx, d.action, { x: 96 * k, y: 1220 * k, w: 780 * k, px: 26 * k, style: "body", lh: 1.3, colour: pair.ink });
    } else {
      drawText(ctx, `${d.series}\n${number} · ${page + 1} of ${total}`, { x: 96 * k, y: 1186 * k, w: 780 * k, px: 26 * k, style: "body", lh: 1.3, colour: pair.ink });
    }
    drawMark(ctx, W - 160 * k, H - 160 * k, 64 * k, pair.ink);
  },
};
