import { BY_US, LETTERS } from "./wordmarkPaths";


/** "Sorted by Us" logo, lockup C: the circle mark, "Sorted" in Herbik Bold and "by Us" at 56% of the size, raised
 *  to superscript (the top of its "b" level with the top of the "d"), so the full name reads at any size (never
 *  "Sorted" on its own). Superscript chosen 1 Dec 2026 from the Figma trial (Augments page, EX-OP outdoor logos). From Figma node 362:14
 *  (Logo Exploration) and the Augments page, "Memory Marker · Lockup options".
 *
 *  Drawn in pixel units for its usual size: the viewBox is 34 units tall, so at 34px (the header and footer)
 *  one unit is one pixel. The mark is a 34px ball with its backwards-S channel cut out as a 4px stroke centred on
 *  rows 9, 17 and 25, so every edge of the three bands (7–11, 15–19, 23–27) is a whole pixel and renders crisp
 *  on standard displays; an even-sized ball keeps the middle band centred. The ball is sized optically (about
 *  12% taller than the d to the baseline). "Sorted" and "by Us" are the outlined Figma paths, scaled to match. The "y" descends a little below the
 *  34-unit box (overflow visible), as a descender should; layout still uses the 34px height.
 *  Filled with currentColor. Keep the logo on whole pixels where it's placed (an even gap to centre in).
 *  `id` must be unique on the page (it names the mask).
 */
export default function Wordmark({ className, title = "Sorted by Us", id = "wm" }: { className?: string; title?: string; id?: string }) {
  const mask = `${id}-channel`;
  return (
    <svg className={className} viewBox="0 0 221.42 34" overflow="visible" fill="currentColor" role="img" aria-label={title}>
      <defs>
        <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="34" height="34">
          <circle cx="17" cy="17" r="17" fill="#fff" />
          {/* the channel's centreline: band, loop round to the right, band, loop round to the left, band */}
          <path
            d="M-2 9H22.37A5.035 4 0 0 1 22.37 17H14.315A5.035 4 0 0 0 14.315 25H36"
            fill="none"
            stroke="#000"
            strokeWidth="4"
          />
        </mask>
      </defs>
      <circle cx="17" cy="17" r="17" mask={`url(#${mask})`} />
      <g transform="scale(0.244604) translate(0 -21.7158)">
        {/* Sorted */}
        {LETTERS.map((l, i) => <path key={i} d={l.d} />)}
        {/* by Us: superscript at 56% of the size (lockup C): the b's ascender (64.944 in its own units, x0.8) sits
            level with the d's (31.92), so it's lifted from the baseline offset (31.92) to 31.92 - 0.8 x 64.944. Same Herbik Bold outline as "Sorted", drawn at
            Figma's 200 size and placed with the same 0.8 scale and offset the letters above use. */}
        <g transform="translate(163 -20.035) scale(0.8)">
          {BY_US.map((d, i) => <path key={i} d={d} />)}
        </g>
      </g>
    </svg>
  );
}
