import { autoTitle as nameFromCopy, isNamed } from "../../../motion/studio/src/naming";
import { groupsOf } from "../../../motion/studio/src/GroupFilter";
import { normalise, templateField, type BaseData, type Template } from "../../../motion/engine";
import { SIZES, type Layout, type StaticData, type StaticFormat } from "../../engine";
import { brandLine } from "../../layouts/brand-line";
import { closingPhrase } from "../../layouts/closing-phrase";
import { decemberGuide } from "../../layouts/december-guide";
import { delivered } from "../../layouts/delivered";
import { goodToKnow } from "../../layouts/good-to-know";
import { photoRequest } from "../../layouts/photo-request";
import { recentlySorted } from "../../layouts/recently-sorted";
import { requestSorted } from "../../layouts/request-sorted";

/** Every still the studio can make. Add new layouts here and in layouts/specs.ts. */
export const LAYOUTS = [brandLine, requestSorted, photoRequest, delivered, recentlySorted, goodToKnow, closingPhrase, decemberGuide] as unknown as Layout[];

/** The groups layouts fall into, in the order they first appear. */
export const GROUPS = groupsOf(LAYOUTS);

/** A name for a piece taken from its own words ("Flowers for Mum in Lekki. She loves yellow."), cut at a word. */
export const autoTitle = (layout: Layout, data: StaticData) => nameFromCopy(layout.name, layout.nameFrom, data);

export const layoutById = (id: string) => LAYOUTS.find((l) => l.id === id) ?? null;

/** A layout seen as a motion template: the controls panel and the data check are the motion studio's own. */
export const asTemplate = (l: Layout) => l as unknown as Template<BaseData>;

/** `named` is false while the title still follows the copy (see autoTitle). */
export type Piece = { _id: string; title: string; named: boolean; layout: string; data: StaticData };
export type SavedExport = { _key: string; format: string; page: number; createdAt: string; filename: string; url?: string };
export type StoredPiece = { _id: string; _updatedAt?: string; title: string; named?: boolean; layout: string; saved?: SavedExport[] } & Record<string, unknown>;

/** Where a layout's data lives on the document, e.g. "brand-line" → "brandLine". */
export const layoutField = templateField;

/** A stored piece with its data repaired against the layout: missing fields filled, off-brand values swapped for the default. */
export function readPiece(doc: StoredPiece): Piece {
  const layout = layoutById(doc.layout);
  const stored = doc[layoutField(doc.layout)];
  if (!layout) return { _id: doc._id, title: doc.title, named: true, layout: doc.layout, data: (stored ?? {}) as StaticData };
  const data = normalise(asTemplate(layout), stored) as unknown as StaticData;
  if (!layout.formats.includes(data.format) || !(data.format in SIZES)) data.format = layout.defaults.format as StaticFormat;
  // pieces from before names followed the copy: ones still called after their layout start following it
  const named = isNamed(doc, layout.name);
  return { _id: doc._id, title: named ? doc.title : autoTitle(layout, data), named, layout: doc.layout, data };
}
