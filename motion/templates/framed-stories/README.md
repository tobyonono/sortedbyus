# Framed stories

A native Cavalry template derived from a frame study of the supplied Seven Mills portrait film. The demo uses Sorted by Us typography, palette, copy and existing film photographs. It adapts the reference's motion and layout system; it is not a pixel-for-pixel reconstruction of its footage or branding.

## Open and edit

The finished package is in `public/motion/framed-stories-cavalry/`:

- `Framed-Stories.cv`: standalone native scene, 1080 × 1920, 29.97002997 fps, 2,185 frames / 72.906 seconds.
- `Framed-Stories.component.cv`: importable version for an existing Cavalry scene.
- `Framed-Stories-Preview.mp4`: full-resolution H.264 render from Cavalry.
- `Framed-Stories-Preview-small.mp4`: lighter 540 × 960 preview.
- `assets/`: the demonstration media and Sanity source manifest.
- `study/`: source frame measurements, timed scene map, overview sheets and transition strips.
- `reference-comparison.jpg`: reference and rendered template at corresponding source frames.

The ZIP includes the lightweight preview. The full-resolution preview is provided separately in the output folder.

The live Cavalry workspace also contains **Framed stories — Sorted by Us**, alongside the two pre-existing compositions. Those compositions were retained.

Open **Control Centre** for the shared palette and typeface, each text block and font size, and each Image Shader's File and Offset. The 30 scene groups are named and numbered in the timeline. Text is live, panels use native rectangle corners, and all animation curves remain editable.

The demo uses the installed **Herbik Regular** font. Choose another installed family through the shared Typeface control if needed. Replacement copy can require a font-size adjustment; re-running the builder refits the configured copy.

Each of the 28 media placements is a native Image Shader. It accepts a still, video or image sequence with **Fit Cover** enabled. Video time is offset to the scene's first frame. Multiple placements can share a source Asset: replace that Asset to update all its placements, or change an individual shader's File to make just one different. The demonstration uses still photographs with a slow scale change. It is silent; the reference's soundtrack is not included.

Media paths in the native files point to this checkout's `public/motion/framed-stories-cavalry/assets` folder. All images are included in the package. If moving it to another machine, relink the missing media to that folder using Cavalry's Assets window. Do not separate the native scene from the supplied assets without relinking.

## Rebuild

Edit `template.json` defaults, or supply a JSON override to the existing bundler:

```sh
MOTION_ASSET_DIR="$PWD/public/motion/framed-stories-cavalry/assets" \
  node motion/build-cavalry-run.mjs framed-stories - \
  public/motion/framed-stories-cavalry/Build-Framed-Stories.js
```

In Cavalry's JavaScript editor, run:

```js
api.load("/absolute/path/to/Build-Framed-Stories.js");
```

The builder creates a new composition; it does not clear an existing scene. Pass a render directory and name to the bundler to render as part of building. There is no Script Library installation and no new Cavalry plugin dependency.

## Frame study

The supplied source is 1080 × 1920 at 30000/1001 fps with 2,185 decoded frames. Every source frame was extracted and measured for interframe difference and colour. Overview sheets and high-frequency strips were inspected around the major changes. `study/scene-timing.json` records the 30 adapted scene boundaries in source frames and seconds. Text and footage cuts can occur within one of these larger scene groups.

Recurring devices:

| Device | Reference evidence | Template implementation |
| --- | --- | --- |
| Brand lock-up | f0–66; repeated around f1880–1952 | Editable two-line type with a horizontal smear entrance and exit |
| Asymmetric title panel | f218–298 | Cream field with a large upper-right rounded panel |
| Expanding arch | f67–87, f299–319 and f1007 onward | Native image rectangle with animated width and top corner radii |
| Framed photograph | f363–447 | Inset, cropped image with one rounded corner and live text |
| Split screen | f534–674 | Upper media, lower media and a rounded side panel with two text stages |
| Layered badge | f907–1006 and f1492–1601 | Independently timed accent edge and front panel; centred, fitted text |
| Layered wipe | f218, f907, f1007, f1363, f1759, f1823 and f2034 regions | Three distinct rounded structural panels with staggered translation |
| Text staging | Especially f373–389 and f544–562 | Native Auto-Animate by line, short drift, four-frame line stagger, 12-frame arrival and five-frame departure |

The shared palette uses espresso, cream and olive. The reference's green identity is deliberately replaced by the project's existing brand tokens.

## Verification

- Built and rendered in Cavalry through its MCP connection.
- Native Render Manager proofs checked for the main layouts and badge fitting.
- Standalone scene imported again; media, typography and a rendered badge proof verified after import.
- The 1080 × 1920 H.264 preview decoded without errors: all 2,185 frames at 29.97 fps.
- All preview frames measured for unexpected empty output; solid fields occur only at the opening, a closing wipe, and the final exit.
- The template remains independent of the web Motion Studio registry. Adding browser rendering and Sanity editing for this third template is a separate integration step.
