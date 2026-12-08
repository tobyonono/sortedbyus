import { defineArrayMember, defineField, defineType } from "sanity";
import { LAYOUT_SPECS } from "../../../../static/layouts/specs";
import { fieldsFor, type Spec } from "./motionComposition";

/**
 * A still made in the Static tool (/studio/static): a social post, story, carousel or print piece from one of
 * the brand's layouts. Generated from the layout files in static/layouts, so the schema always matches what
 * the studio can draw. Set `layout`, then fill only that layout's field; the studio fills anything missing
 * from the layout's defaults and swaps off-brand values for the default.
 */
const LAYOUTS = LAYOUT_SPECS as unknown as (Spec & { formats: string[] })[];
const camel = (id: string) => id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase());

export const staticPiece = defineType({
  name: "staticPiece",
  title: "Static piece",
  type: "document",
  description:
    "A still from a layout in the Static studio (/studio/static). Set `layout`, then fill only that layout's field. Copy must be real: approved lines from docs/brand-voice.md or real requests, with anything unknown left in [square brackets].",
  fields: [
    defineField({ name: "title", type: "string", validation: (r) => r.required() }),
    defineField({ name: "named", type: "boolean", hidden: true, description: "False while the title still follows the piece's copy; the studio sets it true once someone names the piece." }),
    defineField({
      name: "layout",
      type: "string",
      description: LAYOUTS.map((l) => `${l.id}: ${l.description}`).join(" · "),
      options: { list: LAYOUTS.map((l) => ({ value: l.id, title: l.name })) },
      validation: (r) => r.required(),
    }),
    ...LAYOUTS.map((l) =>
      defineField({
        name: camel(l.id),
        title: l.name,
        type: "object",
        description: `${l.description} Formats: ${l.formats.join(", ")}.`,
        hidden: ({ document }) => document?.layout !== l.id,
        // "format" here is one of the layout's own formats, not a video shape
        fields: fieldsFor({ ...l, controls: (l.controls as { type: string }[]).filter((c) => c.type !== "format") }).concat(
          defineField({ name: "format", type: "string", options: { list: l.formats } }),
        ),
      }),
    ),
    defineField({
      name: "exports",
      title: "Exports",
      type: "array",
      description: "Images saved from the studio's Export. Added by the studio.",
      of: [
        defineArrayMember({
          type: "object",
          name: "staticExport",
          fields: [
            defineField({ name: "image", type: "image" }),
            defineField({ name: "format", type: "string" }),
            defineField({ name: "page", type: "number" }),
            defineField({ name: "filename", type: "string" }),
            defineField({ name: "createdAt", type: "datetime" }),
          ],
          preview: { select: { title: "filename", subtitle: "format", media: "image" } },
        }),
      ],
    }),
  ],
  preview: { select: { title: "title", subtitle: "layout" } },
});
