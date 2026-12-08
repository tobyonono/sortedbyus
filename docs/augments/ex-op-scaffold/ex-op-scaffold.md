# EX-OP Scaffold: quiet and loud

Augment: **EX-OP Scaffold** (expressive vs operational). Two modes, one brand. Quiet is how we look wherever
someone is using the service. Loud is how we look wherever we're asking for attention.

In Figma: Augments page, "EX-OP Scaffold · quiet and loud".

## Quiet (operational)
About 90% of what we make: the website, WhatsApp chats and quick replies, quotes, receipts, photo updates,
emails, the inside of a delivery card. The palette as it is today: espresso, cream, apricot, the four earth
colours, butter only on things you can press.

## Loud (expressive)
Never on the website. Films and stills from the motion studio, billboards and outdoor, Instagram posts, stories and films, launches, events, merch, the outside of a parcel
(sticker, wrap).

The logic comes from MoMA PS1's "Read, Watch & Listen" grid (momaps1.org): every piece is one pair, a ground
and a strong ink. The ink colours the type and fills the tag, and the tag's words take the ground colour. Ours
keeps to a warm world, without PS1's neon, and is led by espresso and amber.

| Pair (ink on ground) | Ink | Ground | Contrast |
|---|---|---|---|
| **Amber on espresso (lead)** | #F59A45 | #2F2116 | 7.1:1 |
| **Espresso on amber (lead)** | #2F2116 | #F59A45 | 7.1:1 |
| Amber on umber | #F59A45 | #5A321A | 5.0:1 |
| Coral on oxblood | #FF9B7A | #4A1912 | 7.1:1 |
| Umber on butter | #5A321A | #FEE197 | 8.6:1 |
| Chartreuse on deep moss | #D3E27A | #2A3220 | 9.5:1 |
| Pink on plum | #F5A3C7 | #3B1F33 | 7.7:1 |
| Sky on night | #9FC3F0 | #1E2A3D | 7.9:1 |
| Oxblood on apricot | #4A1912 | #FFEBD0 | 12.5:1 |
| Deep moss on mint | #2A3220 | #BFE0C8 | 9.3:1 |

## The rules
1. Quiet is the default. Go loud only where the job is to get noticed.
2. One pair per piece. In a grid, each tile is one pair, and no two neighbours share one.
3. The ink does the type and fills the tag; the tag's words take the ground. No third colour.
4. Espresso and amber lead. A loud set opens with them, and they're the pair used most.
5. Every pair works both ways round.
6. Every photo sits in a cut frame (Rule 1 in `docs/identity-system.md`): the hero cut on wide formats, the
   sawtooth on tall ones and on cards. Words sit in the block, never on the photo.
7. The website is always quiet, hero included. Loud lives in the motion studio and off the site.
8. Never loud where someone has to act carefully: quotes, receipts, errors, the chat itself.
9. The tokens live in `motion/brand.json` under `loud`: the colours, and the pairs as ink on ground. They aren't
   in the site's stylesheet.
10. Outdoor is signed with the logo (lockup C, in the pair's ink) under the line, inside the block. There's no
    button or tag, because there's nothing to press.
11. Loud pieces keep the site's cuts, and the words always sit inside the coloured block, never on the photo.
    The block is the pair's ground and the words are its ink; the photo runs full bleed behind.
    - **Wide formats** (billboards, banners, 16:9 films): the hero cut, the pointed block from the left, its
      point 12% of the height deep and rounded as on the site.
    - **Tall formats** (posters, stories, 4:5 and 9:16 films): the sawtooth at the foot, teeth as on the site
      (32% of a 28% box), with the flat of the block extended down to hold the words (about 42–44% of the
      height in all).
    - In Figma: "In use: outdoor": a 3:1 billboard, a 2:3 poster and a 9:16 story, each signed with lockup C in amber.
12. Requests are the client's words, in curly quotes, followed by who and where (as the map's request card).
    Use real requests with permission; samples come from the map's stories (`NetworkMap.tsx`) or the approved
    examples in `docs/brand-voice.md`, never written new. Missing details go in [square brackets].
