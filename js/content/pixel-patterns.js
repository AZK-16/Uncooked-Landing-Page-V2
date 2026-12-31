/* ============================================================
   pixel patterns — the square-pixel edges a photo is revealed through
   (js/components/pixel-reveal.js draws them; css/components/pixel-reveal.css).
   the one place to shape them: change a value, reload the page.

   the hero's patterns:
     A   the edge rising from lower left to upper right, generated from a seed
     B   a broken, mostly upright edge with notches, holes and loose pixels close by
         (from the figma design)
     C   a steep diagonal from the top right down to the bottom left, with a zigzag
         cluster near the top and a plus-shaped one near the bottom (figma design)

   ---- which pattern and photo the hero shows ----
   one place: the hero's photo region in index.html (search for data-pattern):
       data-pattern="A"        A, B or C (a name from this file)
       data-photo="lecture-theatre-crowd"
                               lecture-theatre-crowd, hackers-laptops, elo-robot,
                               workshop-presenter, seated-audience or hackathon-table
                               (an id from js/content/hero-photos.js)
   any pattern works with any photo; each photo keeps its own focal points.
   change either, save, reload. (the <img> beside them names the photo's files so it
   starts loading at once; if it names a different photo the right one is swapped
   in, so it can be left alone while reviewing.)

   every pattern is drawn the same way, in this order:
     1. the edge: a stepped line between the photo and the background. it follows a
        straight, leaning line, broken into steps. either generated (each step offset
        a little from the line at random, so the outline is irregular rather than an
        even staircase) or drawn (`steps`: each step set exactly).
     2. detached pixels: single photo pixels (or pairs) just outside the edge.
     3. cutouts: single background-coloured holes just inside the edge.
     4. marks: small drawn shapes (clusters, holes) set against the edge.
     5. hand-placed cells (add / remove), on top of everything above.
     6. never over the text: any cell near the protected elements (data-pixel-protect
        on the element: the hero's heading, paragraph and button) is left out.
   the same seed always gives the same pattern for the same grid.

   layouts: desktop (above 1100px), tablet (781–1100px), mobile (780px and below:
   the stacked hero, phones and small portrait tablets).
   tablet takes desktop's values and changes only what it lists; mobile takes
   tablet's the same way. add / remove are never passed on (the grids differ).
   mobile has its edge across the top of the photo, so each pattern draws its own
   mobile steps and marks rather than reusing the upright ones.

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
     steps         optional: the edge drawn step by step, in place of the generated
                   one (depth, irregularity, cluster and seed then don't shape it):
                   [length, offset] pairs, in order from the start (vertical: the top;
                   horizontal: the left).
                     length   the step's share of the edge's length, in rows of the
                              drawing (B and C are drawn 24 rows long). the drawing is
                              fitted to however many cells the screen has, so a step
                              can come out a cell longer or shorter.
                     offset   cells across from the straight line (position /
                              diagonal), + = into the photo, - = out towards the text
                   e.g. steps: [[4, -1], [2, 0], [3, 2]]  four rows one cell out,
                        two on the line, three two cells in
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

     marks         small drawn shapes set against the edge (clusters of pixels, holes):
                   a list of { at, offset, shape }.
                     at       where along the edge, 0–1 (0 = the start). on a drawn
                              edge, row r of the drawing is r / 24 (e.g. at: 13 / 24)
                     offset   cells across from the edge there, for the shape's top-left
                              corner: 0 = the first photo cell, -1 = just outside it
                     shape    rows of characters, drawn as they look on screen:
                              '#' a photo pixel, '.' a background hole, a space leaves
                              that cell as it is.
                   e.g. { at: 13 / 24, offset: -5, shape: [' # ', '###'] }  a plus-like
                        cluster five cells out from the edge, about halfway down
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
  /* ---- A: the edge rising from lower left to upper right (generated from seed 7) ---- */
  A: {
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

  /* ---- B: a broken, mostly upright edge (the first figma design) ----
     reaches furthest left at the top, bulges right lower down; holes just inside the
     edge, single loose pixels two or so cells out, a notch near the bottom */
  B: {
    desktop: {
      edge: 'vertical',
      relativeTo: 'container',
      cell: { min: 24, size: 3.2, max: 32 },
      position: 0.61,
      diagonal: -0.14,              /* leans the other way to A: further left at the top */
      maxAngle: 26,
      steps: [[4, -1], [2, 0], [3, 2], [1, 0], [1, 1], [1, 0], [1, 0], [2, 2], [2, 0], [1, 3], [2, 2], [2, 0], [1, -2], [1, -3]],
      marks: [
        { at: 2 / 24, offset: 0, shape: ['.'] },      /* a notch in the edge */
        { at: 3 / 24, offset: -2, shape: ['#'] },     /* a loose pixel */
        { at: 3 / 24, offset: 2, shape: ['.'] },      /* a hole */
        { at: 5 / 24, offset: -2, shape: ['#'] },
        { at: 10 / 24, offset: -2, shape: ['#'] },
        { at: 14 / 24, offset: 1, shape: ['..'] },    /* a two-wide hole */
        { at: 17 / 24, offset: -2, shape: ['#'] },    /* the notch near the bottom: one pixel left behind */
        { at: 17 / 24, offset: -6, shape: ['#'] },
        { at: 18 / 24, offset: -5, shape: ['#'] },
        { at: 22 / 24, offset: -2, shape: ['#'] },
      ],
      protect: 1,
      add: [],
      remove: [],
    },

    tablet: {
      cell: { min: 18, size: 3.5, max: 26 },
      position: 0.6,
      diagonal: -0.12,
      maxAngle: 15,
      add: [],
      remove: [],
    },

    mobile: {
      edge: 'horizontal',
      relativeTo: 'frame',
      cell: { min: 12, size: 4.4, max: 20 },
      position: 0.12,
      diagonal: 0,                  /* level, broken up by its steps */
      maxAngle: 10,
      steps: [[3, 0], [2, -1], [3, 1], [2, 0], [1, 2], [3, 1], [2, -1], [3, 0], [2, 1], [3, 0]],
      /* the photo is short here, so holes stay in the edge itself (notches), clear of faces */
      marks: [
        { at: 3 / 24, offset: 0, shape: ['.'] },
        { at: 7 / 24, offset: -2, shape: ['#'] },
        { at: 12 / 24, offset: 0, shape: ['..'] },
        { at: 16 / 24, offset: -2, shape: ['#'] },
        { at: 20 / 24, offset: -3, shape: ['# ', ' #'] },
        { at: 22 / 24, offset: 0, shape: ['.'] },
      ],
      add: [],
      remove: [],
    },
  },

  /* ---- C: a steep diagonal, top right to bottom left (the second figma design) ----
     the photo fills the lower right; a zigzag of loose pixels beside the top, a
     plus-shaped cluster just above where the edge steps out near the bottom */
  C: {
    desktop: {
      edge: 'vertical',
      relativeTo: 'container',
      cell: { min: 24, size: 3.2, max: 32 },
      position: 0.61,
      diagonal: 0.37,
      maxAngle: 40,                 /* its steep lean is the point: allowed further than A's */
      steps: [[1, 3], [1, 3], [1, 2], [1, 1], [1, 0], [3, -1], [1, 0], [1, -1], [5, 0], [1, -2], [1, -2], [5, 0], [2, 2]],
      marks: [
        { at: 0 / 24, offset: 2, shape: ['..'] },     /* holes along the top */
        { at: 1 / 24, offset: 3, shape: ['.', '.'] },
        { at: 2 / 24, offset: 2, shape: ['.'] },
        { at: 1 / 24, offset: -7, shape: [' # ', '# #', ' # ', '#  '] },   /* the zigzag */
        { at: 5 / 24, offset: 3, shape: ['.'] },
        { at: 9 / 24, offset: 1, shape: ['.'] },
        { at: 13 / 24, offset: -5, shape: [' # ', '###'] },   /* the plus */
      ],
      protect: 1,
      add: [],
      remove: [],
    },

    tablet: {
      cell: { min: 18, size: 3.5, max: 26 },
      position: 0.6,
      diagonal: 0.32,
      maxAngle: 30,
      add: [],
      remove: [],
    },

    mobile: {
      edge: 'horizontal',
      relativeTo: 'frame',
      cell: { min: 12, size: 4.4, max: 20 },
      position: 0.15,
      diagonal: 0.3,                /* rises to the right: lower on the left, under the button */
      maxAngle: 18,
      steps: [[3, 0], [2, 1], [2, 0], [3, -1], [2, 0], [2, 1], [1, 0], [3, 0], [2, -1], [2, 0], [2, 0]],
      marks: [
        { at: 3 / 24, offset: -4, shape: [' # ', '###'] },   /* the plus */
        { at: 7 / 24, offset: 0, shape: ['.'] },
        { at: 12 / 24, offset: -3, shape: ['# #', ' # '] },  /* the zigzag, flattened to fit above the edge */
        { at: 21 / 24, offset: 2, shape: ['..'] },
      ],
      add: [],
      remove: [],
    },
  },
};
