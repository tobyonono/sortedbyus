# Motion signature: step, then rest

Augment: **Motion Signature**. One way of moving, shared by every film, template and experiment.

## The idea
Air and levels, in motion. The staggered type steps down the page in levels, and the sawtooth is a line that steps
and then rests. Motion does the same: things lift into place one level at a time, settle, and leave room before
the next move. A film breathes the way the layout does.

## The rules
These stay the same everywhere. Their numbers live in `motion/brand.json` under `signature`.

1. **Lift.** Things arrive from below, rising about 3% of the frame's height (`riseShare`), and fade up as they
   rise. Weight coming off is the promise, so motion goes up.
2. **Levels.** A group arrives as a sequence of levels: line by line, wave by wave, each a little after the last.
3. **Two steps at most.** Each moment has one or two moves (`maxSteps`). A headline's two lines rise one after the
   other; a camera pulls back, then glides in. A third move waits for the next moment.
4. **Settle, then rest.** Arrivals land on the soft ease-out (`ease.out`) with no bounce or overshoot, then rest for
   at least 0.6s (`restSeconds`) before the next move. The rest is the air.
5. **Travel eases both ways.** Moves that start from still ease in and out (`ease.standard`), so they don't jolt.
   Only arrivals use the strong ease-out.

## Camera films: the drift
A camera travelling over a big canvas (the card journey) is the one exception to the rest. A camera that stops dead
on a wall of cards reads as a freeze, so it never fully stops:
- **On each stop, it drifts** slowly towards the place it's going next, about 7% of the frame's short side per
  second (`cameraDriftPerSecond`), and pushes in a little.
- **It leaves from the drift** into the pull-back and glide, and lands on the next stop still moving.

Everything else in a camera film follows the rules above: the request on each card rises in and stays.

## What stays free
Layout, canvas size and shape, which things move, colours from the palette, type size, and how long a film runs.
Experiments can push all of these as far as they like and still be ours, provided they move by the rules above.

## The reference films
Both are in Cavalry, made in November 2026.
- **"Step, then rest"** (4:5): "More life," then "less admin" rise onto their levels over the footer banner's
  photo (espresso at 52%). The sawtooth lifts in from the foot one tooth at a time, then the logo settles onto it.
- **Card journey** (16:9): the camera works down the staggered wall of requests, so the cards rise into view.
  On each featured card it drifts towards the next one and pushes in slowly while the request rises in and stays.
  Then it pulls back and glides on, landing still moving.

## How the templates apply it
| Template | Under the signature |
|---|---|
| Card journey | The camera drifts towards the next card in place of a hold, pulls back, then glides in. Requests rise in and stay. |
| Title card | Each line rises onto its level, with at least 0.6s between lines and a hold at the end. "Stepped" sets the lines like the site's staggered type, each starting where the one above ends. |
| Photo + caption | The push-in eases towards 100%; the caption rises once the photo has slowed. |
| Photo mosaic | Tiles arrive in two waves, a checkerboard (every other tile, then the rest), each rising 3% of the frame with a rest between the waves. The word rises in once the grid has rested. |
| Word roll | Each word rises into the slot from below and rests at least 0.6s before the next. |
| Request card | Fields fill one at a time, with a short rest after each. Nothing bounces. |
| Sort flash | The flashes stay fast: that's the busy week. "Sorted by Us" rises and rests, and the contrast tells the story. |

## In the studio
Card journey, Title card, Word roll and Photo mosaic follow the signature. Their springs can't overshoot (`noBounce` in
`motion/engine/spring.ts` raises the damping to critical), rests can't be set below 0.6s, and words and lines only
rise. The other templates still move the old way.

## Checks before a film goes out
- Does anything bounce or overshoot? Swap it for the ease-out.
- Is any moment doing three things at once? Split it across two moments.
- Does every arrival get its rest before the next move?
- In a camera film, does the camera ever stop dead? Give it a drift towards the next stop.
