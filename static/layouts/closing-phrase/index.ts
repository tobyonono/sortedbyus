// "Photo with a closing phrase": the site's closing banner as a post. The photo runs full bleed under the
// footer's espresso overlay and the phrase sits on it in apricot, plain or on staggered levels. No cut: the
// overlay is the frame here, by the owner's call. Figma: Augments → Social · photo with a closing phrase.
import { drawGuides, drawMark, drawPhoto, fontCss, hex, keepClear, type Layout, type StaticData } from "../../engine";
import spec from "./layout.json";

export interface ClosingPhraseData extends StaticData {
  photo: string;
  overlay: number;
  line1: string;
  line2: string;
  setting: "plain" | "levels";
  /** A level for each word, in order: 0 the baseline, 1 a level up, -1 a level down. */
  levels: number[];
}

export const closingPhrase: Layout<ClosingPhraseData> = {
  ...(spec as unknown as Pick<Layout<ClosingPhraseData>, "id" | "name" | "description" | "formats" | "controls" | "defaults">),
  // closing phrases already on the site's pages, word for word. Only "More life, less admin" is set on levels.
  presets: [
    // "More life, less admin" sits on 0, 1, 0, -1, as Stagger.tsx sets it on the site
    { label: "More life, less admin (on levels)", data: { line1: "More life,", line2: "less admin", setting: "levels", levels: [0, 1, 0, -1] } },
    { label: "All the plans, no planning", data: { line1: "All the plans,", line2: "no planning", setting: "plain" } },
    { label: "Home sorted. Feet up.", data: { line1: "Home sorted.", line2: "Feet up.", setting: "plain" } },
    { label: "From your list to their door", data: { line1: "From your list", line2: "to their door", setting: "plain" } },
  ],
  pages: () => ["Post"],
  images: (d) => (d.photo ? [d.photo] : []),
  textures: () => [],

  draw(ctx, _page, d, env) {
    const { width: W, height: H } = env;
    const k = W / 1080;
    const clear = keepClear(env);
    drawPhoto(ctx, d.photo, 0, 0, W, H, env);
    ctx.fillStyle = hex("espresso");
    ctx.globalAlpha = d.overlay / 100;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;

    const x0 = 96 * k;
    const room = W - 192 * k;
    const middle = clear.top + (H - clear.top - clear.bottom) * 0.47;
    ctx.fillStyle = hex("apricot");
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const lines = [d.line1, d.line2].map((l) => l.trim()).filter(Boolean);

    if (d.setting === "levels") {
      // every word starts where the last one ends, a level (0.9em) up or down; sized so the run fills the width
      const words = lines.join(" ").split(/\s+/).filter(Boolean);
      let px = 99 * k;
      const run = () => {
        ctx.font = fontCss("display", px);
        return words.reduce((sum, word) => sum + ctx.measureText(word).width, 0) + (words.length - 1) * px * 0.22;
      };
      while (run() > room && px > 40 * k) px *= 0.97;
      const levels = words.map((_, i) => Number(d.levels?.[i]) || 0);
      // the whole staircase is centred, whatever levels are chosen
      const centre = (Math.max(...levels) + Math.min(...levels)) / 2;
      let x = x0;
      words.forEach((word, i) => {
        ctx.fillText(word, x, middle + px * 0.34 - (levels[i] - centre) * px * 0.9);
        x += ctx.measureText(word).width + px * 0.22;
      });
    } else {
      let px = 128 * k;
      const widest = () => {
        ctx.font = fontCss("display", px);
        return Math.max(0, ...lines.map((l) => ctx.measureText(l).width));
      };
      while (widest() > room && px > 40 * k) px *= 0.97;
      const lh = px * 1.04;
      lines.forEach((line, i) => ctx.fillText(line, x0, middle - (lines.length * lh) / 2 + i * lh + lh / 2 + px * 0.34));
    }
    drawMark(ctx, W - 160 * k, H - clear.bottom - 64 * k, 64 * k, "apricot");
    drawGuides(ctx, env);
  },
};
