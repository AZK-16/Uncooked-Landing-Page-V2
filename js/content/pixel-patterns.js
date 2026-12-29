/* ============================================================
   pixel patterns — the square-pixel edges a photo is revealed through
   (js/components/pixel-reveal.js draws them; css/components/pixel-reveal.css).
   the one place to shape them: change a value, reload the page.

   a pattern is picked by name: data-pattern on the element (the hero: index.html,
   .hero-media). add another named pattern below and point data-pattern at it.
   the photo, and where it's cropped, are set separately (js/content/hero-photos.js),
   so any photo can go with any pattern.

   every pattern is drawn the same way, in this order:
     1. the edge: a stepped line between the photo and the background. it follows a
        straight, leaning line, broken into steps; each step is offset a little from
        the line, so the outline is irregular rather than an even staircase.
     2. detached pixels: single photo pixels (or pairs) just outside the edge.
     3. cutouts: single background-coloured holes just inside the edge.
     4. hand-placed cells (add / remove), on top of everything above.
     5. never over the text: any cell near the protected elements (data-pixel-protect
        on the element: the hero's heading, paragraph and button) is left out.
   the same seed always gives the same pattern for the same grid.

   layouts: desktop (above 1100px), tablet (781–1100px), mobile (780px and below:
   the stacked hero, phones and small portrait tablets).
   tablet takes desktop's values and changes only what it lists; mobile takes
   tablet's the same way. add / remove are never passed on (the grids differ).

   the settings, per layout:

     edge          'vertical'   the edge runs top to bottom, the photo on the right
                   'horizontal' the edge runs left to right, the photo below
     relativeTo    what position / diagonal are fractions of:
                   'container'  the whole hero (its width, for a vertical edge)
                   'frame'      the photo region (its height, for a horizontal edge;
                                0 = its top edge, negative = up into the gap above)

     cell          pixel size, like css clamp(): { min px, size, max px }. size is a
                   % of the area the pixels are drawn on (the photo region plus how
                   far its pixels may step out: the square root of its width × height),
                   so the cells grow and shrink with that area, never past min or max.
                   the grid then fits the edge's length exactly, so the final size
                   can differ from this by a fraction of a pixel (still min–max).
                   starting ranges: desktop 24–32, tablet 18–26, mobile 12–20.

     position      where the edge sits, as a fraction (see relativeTo), measured at
                   the middle of its length. desktop 0.6 = 60% across the hero.
     diagonal      how much it leans: the difference between its two ends, as a
                   fraction. + = rises from lower left to upper right (the photo
                   reaches further left at the bottom); 0 = straight.
     maxAngle      the shallowest the edge may lean, in degrees off straight (vertical
                   edge: off upright; horizontal: off level). diagonal is a fraction
                   of the width, so on wide, short screens it can lean a long way
                   and reach under the text; this keeps it steeper there. leave it
                   out (or null) for no limit.
     depth         how far, in cells, each step may sit off the straight line
     irregularity  0–1: how much of that depth the steps use. 0 = a tidy staircase
                   along the line; 1 = steps anywhere within the depth.
     cluster       [min, max] cells along the edge per step: the size of the blocks
                   the outline is built from (bigger = calmer, chunkier).

     detached      photo pixels standing alone outside the edge:
                     count      how many
                     distance   [min, max] cells out from the edge (2+ keeps a gap)
                     pairs      0–1: the chance one gets a neighbour (a pair)
                     along      [from, to] where along the edge they may appear,
                                0–1 (vertical: 0 = top; horizontal: 0 = left)
     cutouts       background holes just inside the photo:
                     count      how many
                     inset      [min, max] cells in from the edge
                     along      [from, to] as above

     protect       cells of clear space kept round the protected text
     seed          any whole number: change it for a different arrangement with the
                   same settings

     add, remove   hand-placed cells: [along, offset] pairs.
                     along    which cell along the edge, counted from the start
                              (vertical: the top row = 0; horizontal: the left
                              column = 0); negative counts back from the end (-1 =
                              the last)
                     offset   cells across from the edge at that point: 0 = the
                              first photo cell, 1 = one further into the photo,
                              -1 = the background cell just outside it, -3 = three out
                   they're placed relative to the edge, so they stay attached to the
                   same part of the outline when the grid changes size.
                   e.g. add: [[4, -3]]  a detached pixel 3 cells out, 5th row down
                        remove: [[10, 1]]  a hole one cell into the photo, 11th row
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.pixelPatterns = {
  /* the hero: the photo on the right, its edge rising from lower left to upper right */
  'hero-rise': {
    desktop: {
      edge: 'vertical',
      relativeTo: 'container',
      cell: { min: 24, size: 3.2, max: 32 },
      position: 0.6,
      diagonal: 0.22,
      maxAngle: 26,
      depth: 2,
      irregularity: 0.8,
      cluster: [2, 4],
      detached: { count: 6, distance: [2, 3], pairs: 0.35, along: [0.12, 1] },
      cutouts: { count: 3, inset: [1, 2], along: [0, 0.85] },
      protect: 1,
      seed: 7,
      add: [],
      remove: [],
    },

    tablet: {
      cell: { min: 18, size: 3.5, max: 26 },
      position: 0.6,
      diagonal: 0.16,
      maxAngle: 15,                 /* steeper on short, wide screens (landscape phones, zoomed-in laptops) */
      detached: { count: 4 },
      cutouts: { count: 2 },
      add: [],
      remove: [],
    },

    mobile: {
      edge: 'horizontal',
      relativeTo: 'frame',
      cell: { min: 12, size: 4.4, max: 20 },
      position: 0.1,
      diagonal: 0.2,
      maxAngle: 10,                 /* stays mostly level */
      depth: 1,
      irregularity: 0.9,
      cluster: [3, 5],              /* longer, calmer steps than the bigger screens */
      detached: { count: 3, distance: [2, 2], pairs: 0.3, along: [0, 1] },
      cutouts: { count: 1, inset: [1, 2], along: [0.1, 0.9] },
      add: [],
      remove: [],
    },
  },
};
