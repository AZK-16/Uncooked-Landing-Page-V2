/* ============================================================
   hero slideshow — which photos and pixel patterns the hero cycles through,
   and how fast. the one place to set it: change a value, reload the page.
   run by js/components/pixel-slideshow.js, on the hero's photo region
   (index.html: data-slideshow="heroSlideshow").

   the photos and the patterns each go round in their own order, independently:
   slide n shows photos[n % (number of photos)] with patterns[n % (number of
   patterns)], and the whole round repeats after their lowest common multiple of
   slides (worked out from the lists, so any number of either works). with the 6
   photos and 3 patterns below that's 6 slides:
      1 A · 2 B · 3 C · 4 A · 5 B · 6 C · (1 A …)
   (1–6 = HERO 1–6: lecture-theatre-crowd, hackers-laptops, elo-robot,
   workshop-presenter, seated-audience, hackathon-table.) the pattern order
   carries on when the photos start again; it's never reset (with 4 photos it
   would run 1 A · 2 B · 3 C · 4 A · 1 B … through all 12 pairings).

     autoplay     true   cycle through them
                  false  stand still on the photo + pattern named in index.html
                         (data-photo, data-pattern on the hero's photo region):
                         for previewing one pairing while adjusting a design
     photos       photo ids, in order (js/content/hero-photos.js). the first
                  should match the page's <img> and data-photo, so it loads first
     patterns     pattern names, in order (js/content/pixel-patterns.js). the
                  first should match data-pattern
     displayMs    how long each slide stays, fully shown and perfectly still,
                  before it changes (ms)
     transition   how one slide changes into the next: square cells of the next
                  slide replace the current one, first single cells here and
                  there, then spreading into larger connected areas until the next
                  photo and its pixel pattern are fully in place. a cell that's
                  photo in both becomes the new photo there; photo only before, it
                  becomes background; photo only after, the new photo appears.
                  separate from the patterns' own settings (pixel-patterns.js).
         durationMs         how long the change takes (ms). the cells change at a
                            steady pace from start to end
         cell               the transition's square size, compared with the
                            patterns' squares: 1 = the same squares; 0.5 = each
                            split in four (finer); 2 = two by two (chunkier). always
                            a whole fraction or multiple, so it lines up with them
         cluster            about how many cells each growing cluster takes in:
                            smaller = more, smaller clusters (closer to a scatter);
                            bigger = fewer, broader ones
         stagger            0–1: how spread out the clusters' start times are, and
                            how ragged their edges. 0 = they all start together,
                            smooth-edged; 1 = some start right away, some late
         direction          where the change starts: 'none' (all over), 'left',
                            'right', 'top' or 'bottom'
         directionStrength  0–1: how strongly it follows that direction (0 = not
                            at all, 1 = a straight sweep)
         seed               any whole number: the order the cells change in. the
                            same seed gives the same order (each slide moves it on
                            by one, so every change looks a little different but
                            always the same way)

   it never runs for anyone who has asked their system for reduced motion: they
   see the first slide (photo 1 with pattern A), still. it pauses while the hero
   is off screen or the tab is hidden, and waits for the next photo if it hasn't
   loaded yet (a photo that fails to load is skipped). the transition never runs
   for reduced motion either.

   accessibility: it plays on its own, with no way to pause, stop or hide it, so it
   does not meet WCAG 2.2.2 (pause, stop, hide). needs a pause control (or to stop
   after a few rounds) before it goes live.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.heroSlideshow = {
  autoplay: true,
  photos: ['lecture-theatre-crowd', 'hackers-laptops', 'elo-robot', 'workshop-presenter', 'seated-audience', 'hackathon-table'],
  patterns: ['A', 'B', 'C'],
  displayMs: 4500,
  transition: {
    durationMs: 1100,
    cell: 1,
    cluster: 24,
    stagger: 0.6,
    direction: 'none',
    directionStrength: 0.35,
    seed: 1,
  },
};
