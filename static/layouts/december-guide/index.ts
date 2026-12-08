// "December guide": "Before I land", a pocket guide (105 × 148 mm) for people flying home for December. One
// loud pair, amber and espresso, both ways round. The cover photo sits in the sawtooth; requests are real map
// stories in curly quotes with who and where; places stay in [brackets] for the owner to fill.
// Figma: Augments → Artifacts · delivery card and December guide.
import { drawLockup, drawPhoto, drawText, fillBlock, groundTextures, hex, lockupWidth, sawBlock, type Ground, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface DecemberGuideData extends StaticData, Ground {
  photo: string;
  title: string;
  sub: string;
  requestsTitle: string;
  requests: { _key: string; credit: string; ask: string }[];
  note: string;
  placesTitle: string;
  places: { _key: string; occasion: string; place: string }[];
  descriptor: string;
  contact: string;
  /** "ground/ink", e.g. "espresso/amber". */
  pair: string;
}

export const decemberGuide: Layout<DecemberGuideData> = {
  ...(spec as unknown as Pick<Layout<DecemberGuideData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  pages: () => ["Cover", "Requests", "Places", "Back"],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: (d) => groundTextures(d, (d.pair ?? "").split("/")[0] || "espresso"),

  draw(ctx, page, d, env) {
    const { width: W, height: H } = env;
    const s = W / 420; // the Figma frames are 420 × 592
    // one pair, both ways round: dark ground with light type, and the requests page the other way
    const [dark = "espresso", light = "amber"] = (d.pair ?? "").split("/");
    const fill = (colour: string) => {
      ctx.fillStyle = hex(colour);
      ctx.fillRect(0, 0, W, H);
    };

    if (page === 0) {
      fill(dark);
      drawPhoto(ctx, d.photo, 0, 0, W, 380 * s, env);
      fillBlock(ctx, sawBlock(0, 300 * s, W, H - 300 * s, 53.04 * s, 7.6 * s), dark, d, env);
      drawText(ctx, d.title, { x: 36 * s, y: 372 * s, w: 348 * s, px: 46 * s, lh: 1.2, colour: light, maxH: 60 * s });
      drawText(ctx, d.sub, { x: 36 * s, y: 432 * s, w: 300 * s, px: 18 * s, style: "body", lh: 1.35, colour: light, maxH: 76 * s });
      drawLockup(ctx, 36 * s, 525 * s, (150 / 221.42) * 34 * s, light);
      return;
    }
    if (page === 1) {
      fill(light);
      drawText(ctx, d.requestsTitle, { x: 32 * s, y: 34 * s, w: 356 * s, px: 30 * s, lh: 1.2, colour: dark });
      let y = 96 * s;
      for (const r of d.requests) {
        y = drawText(ctx, r.ask, { x: 32 * s, y, w: 356 * s, px: 18 * s, lh: 1.33, colour: dark });
        y = drawText(ctx, r.credit, { x: 32 * s, y: y + 4 * s, w: 356 * s, px: 12 * s, style: "body", lh: 1.33, colour: dark }) + 20 * s;
      }
      drawText(ctx, d.note, { x: 32 * s, y: 548 * s, w: 356 * s, px: 13 * s, style: "bodyMedium", lh: 1.25, colour: dark });
      return;
    }
    if (page === 2) {
      fill(dark);
      const under = drawText(ctx, d.placesTitle, { x: 32 * s, y: 34 * s, w: 356 * s, px: 30 * s, lh: 1.15, colour: light });
      let y = Math.max(150 * s, under + 40 * s);
      for (const p of d.places) {
        y = drawText(ctx, p.occasion, { x: 32 * s, y, w: 356 * s, px: 13 * s, style: "body", lh: 1.25, colour: light });
        y = drawText(ctx, p.place, { x: 32 * s, y: y + 4 * s, w: 356 * s, px: 20 * s, lh: 1.3, colour: light }) + 22 * s;
      }
      return;
    }
    fill(dark);
    const h = (230 / 221.42) * 34 * s;
    drawLockup(ctx, (W - lockupWidth(h)) / 2, 250 * s, h, light);
    drawText(ctx, d.descriptor, { x: 60 * s, y: 320 * s, w: 300 * s, px: 15 * s, style: "body", lh: 1.4, colour: light, align: "center", alpha: 0.85 });
    drawText(ctx, d.contact, { x: 60 * s, y: 540 * s, w: 300 * s, px: 13 * s, style: "body", lh: 1.25, colour: light, align: "center", alpha: 0.6 });
  },
};
