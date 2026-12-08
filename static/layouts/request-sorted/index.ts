// "A request, sorted": the map's request card on cream. Who and where, the ask, and our reply on the sawtooth.
// Figma: Augments → Grid (off-site) · social templates → "Post · A request, sorted".
import { STORIES } from "../../../src/lib/stories";
import { drawMark, drawText, fillBlock, fontCss, groundTextures, hex, roundRect, sawBlock, who, type Ground, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface RequestSortedData extends StaticData, Ground {
  label: string;
  from: string;
  where: string;
  ask: string;
  reply: string;
  colour: string;
}

export const requestSorted: Layout<RequestSortedData> = {
  ...(spec as unknown as Pick<Layout<RequestSortedData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  // the map's stories (src/lib/stories.ts)
  presets: STORIES.map((s) => ({ label: `${who(s.from, s.where)}: ${s.ask}`, data: { from: s.from, where: s.where, ask: `${s.ask}.`, reply: s.reply } })),
  pages: () => ["Post"],
  images: () => [],
  textures: (d) => groundTextures(d, d.colour),

  draw(ctx, _page, d, env) {
    const { width: W, height: H } = env;
    const k = W / 1080;
    ctx.fillStyle = hex("cream");
    ctx.fillRect(0, 0, W, H);
    drawText(ctx, d.label, { x: 96 * k, y: 96 * k, w: 888 * k, px: 30 * k, style: "bodyMedium", lh: 1.2, colour: "espresso" });

    const card = { x: 96 * k, y: 230 * k, w: 888 * k, h: 860 * k };
    const shape = roundRect(card.x, card.y, card.w, card.h, 12 * k);
    ctx.fillStyle = hex("card");
    ctx.fill(shape);
    ctx.save();
    ctx.clip(shape);
    // the card's sawtooth foot holds our reply
    fillBlock(ctx, sawBlock(card.x, card.y + 520 * k, card.w, 340 * k, 108.8 * k, 14 * k), d.colour, d, env);
    ctx.restore();

    const x = card.x + 56 * k;
    const w = card.w - 112 * k;
    drawText(ctx, who(d.from, d.where), { x, y: card.y + 56 * k, w: w - 220 * k, px: 30 * k, style: "body", lh: 1.2, colour: "apricot" });
    // the "Sorted" tag: the reply's colour, so the card stays one accent (and apricot stays type, never a fill)
    const pill = { w: 190 * k, h: 64 * k };
    ctx.fillStyle = hex(d.colour);
    ctx.fill(roundRect(card.x + card.w - 56 * k - pill.w, card.y + 44 * k, pill.w, pill.h, pill.h / 2));
    ctx.font = fontCss("bodyMedium", 28 * k);
    ctx.fillStyle = hex("espresso");
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("Sorted", card.x + card.w - 56 * k - pill.w / 2, card.y + 44 * k + pill.h / 2 + 1 * k);
    ctx.textAlign = "left";

    drawText(ctx, d.ask, { x, y: card.y + 150 * k, w, px: 64 * k, lh: 1.15, colour: "apricot", maxH: 350 * k });
    drawText(ctx, d.reply, { x, y: card.y + 669 * k, w, px: 34 * k, style: "body", lh: 1.4, colour: "espresso", maxH: 150 * k });
    drawMark(ctx, W - 160 * k, H - 160 * k, 64 * k, "espresso");
  },
};
