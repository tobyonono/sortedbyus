# CTA icon drawing rules

The reference is the filled arrow in [Button.tsx](../src/components/ui/Button.tsx). Measurements come from its path on an `8.67 × 7.35` viewBox. The button displays it at `14 × 12` px. The standalone arrow keeps the exact contour and scales it by `1.8` on a `24 × 24` grid.

| Feature | Source units | In the CTA | On the 24-unit grid |
|---|---:|---:|---:|
| Shaft at the tail | 1.31 | 2.12 px | 2.36 |
| Shaft near the arrowhead | 0.83 | 1.34 px | 1.49 |
| Head arm at the outside cut | 1.23–1.24 | 1.98–2.00 px | 2.21–2.23 |
| Head arm at the inner junction | 0.92–0.93 | 1.49–1.50 px | 1.66–1.67 |

Head weights are measured perpendicular to each outside edge. The shaft narrows by about 37% and the head arms by about 25%. The outside head edges sit at 48° to the shaft. The diagonal cuts at their ends sit at 45°.

## Draw new icons

- **Grid and weight.** Use a `24 × 24` viewBox and `currentColor`. Start utility outlines at `2.15` units. That renders at roughly `1.43` px on a 16 px icon. Center the visible shape and leave room for corners and diagonal tips.
- **Direction.** Rotate the original contour for full arrows. Keep the 48° head angle, the narrowing shaft, and the angled cuts. Chevrons use the head alone, with a clean inner join.
- **Compound marks.** Shorten and redraw arrows that share a canvas with a tray or frame. The compact arrow goes from `2.20` to `1.44` units across the shaft, keeping its weight close to the full arrow. Leave a visible gap between the two shapes at 16 px.
- **Terminals and shapes.** Use straight cuts and crisp joins. Keep closed forms, such as the envelope and calendar, at a steady weight. Use curves where they identify the object, such as the search lens or map pin. Favor one clear silhouette for play.
- **Proof.** Review every icon at 16 px and 24 px on light and dark backgrounds. Check the silhouette, gaps, and apparent weight beside adjacent icons. Label icon-only controls and hide decorative icons from assistive technology.

The individual SVGs are in [`public/icons`](../public/icons).
