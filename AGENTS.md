<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Brand work: read the rules first

Before making or changing anything people will see as Sorted by Us (Figma frames, augment samples, social,
outdoor, motion studio templates, site copy), read these and check the piece against them:

- `docs/identity-system.md`: Rule 1 (every photo sits in a cut frame, never bare), "Which cut, which colour,
  where", and one cut per surface.
- `docs/brand-voice.md`: the copy rules, approved lines and request examples. Run the copy linter on new words.
- `docs/augments/generative-prompt-system/brand-brief.md`: the one-page brief.
- The augment's own doc in `docs/augments/`, and the notes on any Figma frame you're extending.

This applies even when the starting point is an outside reference (another brand's site, a mood board): take
the idea, then apply our rules to it.

**Content:** use real content from the repo, such as the map's stories (`STORIES` in
`src/components/sections/NetworkMap.tsx`) or the approved lines in `docs/brand-voice.md`. Don't write new
requests, quotes, names or claims for samples; put anything missing in [square brackets] for the owner.

**When you hand it over:** list which rules the piece follows, and flag anything that bends one.
