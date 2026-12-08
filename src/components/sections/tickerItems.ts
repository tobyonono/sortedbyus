import type { TickerItem } from "./RequestTicker";
import { pic, type SanityImg } from "@/lib/sanity/image";

/** Card sizes and offsets for the scrolling request strip, in order (they repeat if there are more cards). */
const SHAPES = [
  { w: 1, h: 230, y: 40 }, { w: 1.15, h: 300, y: 0 }, { w: 0.9, h: 250, y: 70 }, { w: 1.25, h: 220, y: 20 },
  { w: 0.95, h: 280, y: 56 }, { w: 1.1, h: 320, y: 8 }, { w: 1, h: 220, y: 84 }, { w: 1.2, h: 260, y: 30 },
  { w: 0.95, h: 300, y: 0 }, { w: 1.1, h: 240, y: 64 },
];

type Tone = NonNullable<TickerItem["tone"]>;

/** Home page order: the earth colours with the three secondary pairs between them, so the first few cards mix both. */
export const HOME_TONES: Tone[] = ["terracotta", "amber-espresso", "caramel", "coral-oxblood", "taupe", "amber-umber", "olive", "espresso", "muted", "apricot"];
/** Service page order. Each service starts two colours further along (`start`), and the secondary pairs are
 *  spaced so any four cards in a row include at least one. */
export const SERVICE_TONES: Tone[] = ["terracotta", "amber-espresso", "caramel", "espresso", "coral-oxblood", "taupe", "muted", "amber-umber", "olive"];

/** CMS examples -> ticker cards: a photo card when the editor added a photo, otherwise the next brand colour,
 *  counting from `start` in the list. */
export function tickerItems(examples: { label: string; text: string; image?: SanityImg }[] | null | undefined, tones: Tone[], start = 0): TickerItem[] {
  let t = start;
  return (examples ?? []).map((e, i) => {
    const p = pic(e.image);
    return { label: e.label, text: e.text, ...SHAPES[i % SHAPES.length], ...(p ? { img: p } : { tone: tones[t++ % tones.length] }) };
  });
}
