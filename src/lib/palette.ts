/**
 * Palette hierarchy (tokens in globals.css):
 * - Primary, the brand itself: espresso and apricot (plus the cream page). Header, footer, hero bands, text.
 * - Secondary, the earth family: caramel, olive, terracotta, taupe. Section bands, tiles and card cuts.
 * - Actions only: butter (butter-hover is its hover state). Buttons, focus, the request card.
 *   Butter never colours a cut, so a yellow thing on the page always means "you can press this".
 *
 * Card sets take their cut colours from EARTH in this one order, so every set looks varied but the rhythm is
 * the same on every page. The About value tiles are the one tuned exception (Principles.tsx).
 */
export const EARTH = ["var(--caramel)", "var(--olive)", "var(--terracotta)", "var(--taupe)"] as const;

/** The cut colour for the card at position i in a set. */
export const earth = (i: number) => EARTH[i % EARTH.length];

/**
 * Eyebrow pill colours for the service pages: each service takes one pair from the extended (loud) palette,
 * the dark colour as the fill and its bright partner for the words (motion/brand.json `loud.pairs`, every pair
 * 5:1 or better). This is the one place the extended palette appears on the site; everything else stays on
 * the palette above. The pairs that use apricot or butter are left out.
 */
export const SERVICE_PILL: Record<string, { fill: string; ink: string }> = {
  "shopping-sourcing": { fill: "#5a321a", ink: "#f59a45" }, // umber, amber
  "gifts-celebrations": { fill: "#3b1f33", ink: "#f5a3c7" }, // plum, pink
  "travel-holidays": { fill: "#1e2a3d", ink: "#9fc3f0" }, // night, sky
  "errands-admin": { fill: "#2a3220", ink: "#d3e27a" }, // deep moss, chartreuse
  "home-lifestyle": { fill: "#2a3220", ink: "#bfe0c8" }, // deep moss, mint
  "events-experiences": { fill: "#4a1912", ink: "#ff9b7a" }, // oxblood, coral
};
