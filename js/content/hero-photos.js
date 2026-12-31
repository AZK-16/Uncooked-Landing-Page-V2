/* ============================================================
   hero — the event photos for the split hero's photo region (hero-pixel-reveal).
   the one place to list them, their files and where each one is cropped.
   used by the hero's pixel reveal (js/components/pixel-reveal.js): data-photo on
   the hero's photo region names which one shows (by id).

   in order: HERO 1–6 (the order they're listed in below; the slideshow's own
   order is js/content/hero-slideshow.js).

   the files: assets/hero/pixel-reveal/ — whole landscape photos, webp, each in
   two widths (one photo: the browser downloads just the one it needs):
     large   for big and high-density screens (the desktop photo region is
             about 600–830 css px wide and the full screen height). 2400px
             wide, or the photo's own full width where it's smaller than that
             (never enlarged): HERO 3 1721px, HERO 4 1224px, HERO 6 2360px
     small   1200px wide, for phones and standard screens
   shapes: 3:2 (HERO 2, 5), 16:9 (HERO 3, 6), about 1.8–1.9:1 (HERO 1, 4).
   webp quality 85. their sources (figma svg exports with the original photos
   inside, or the camera jpg): design-source/hero/hero imgs NEW/HERO 1–6 *
   (HERO 1 and 6 are the frame their figma exports show: HERO 1 with the
   ceiling trimmed off the top, HERO 6 a 16:9 window of a wider photo).
   HERO 4 (both files) and HERO 6's small file are lightly sharpened (unsharp
   mask) after resizing. the photos they replaced: design-source/hero/superseded/

   nothing is cut, masked or bordered in the files: the hero crops each photo
   live (object-fit: cover), so any photo works with any pixel edge.

   fields, per photo:
     id         a short name, to refer to it (e.g. to pair it with a pixel edge)
     alt        '' — decorative: the photo region is hidden from screen readers
     large, small   { src, width, height } of each file (the sizes stop the page
                    shifting while it loads)
     focus      which part stays in view when the region crops it (css
                object-position 'x y': 50% 50% = the middle; lower x keeps more of
                the left, lower y more of the top). one per layout:
                  desktop   the tall, narrow region on the right (about half the
                            photo's width shows; the whole height)
                  tablet    narrower still (about 40% of the width shows)
                  mobile    the full-width landscape region under the text (4:3:
                            nearly the whole photo shows)
                  tabletPortrait  optional: tablets held upright, where the
                            region is tallest and narrowest (only a strip of
                            the photo shows beside the text). without it,
                            tablet's is used.
                y only matters where the region is wider than the photo (e.g. a
                phone on its side); it's set to keep faces in.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.heroPhotos = {
  folder: 'assets/hero/pixel-reveal/',
  photos: [
    {
      id: 'lecture-theatre-crowd',      // HERO 1 — KCL Tomorrow's Intelligence: a crowded lecture theatre (086)
      alt: '',
      large: { src: 'hero-1-lecture-theatre-crowd-2400.webp', width: 2400, height: 1328 },
      small: { src: 'hero-1-lecture-theatre-crowd-1200.webp', width: 1200, height: 664 },
      focus: { desktop: '62% 60%', tablet: '62% 60%', mobile: '50% 60%' },
    },
    {
      id: 'hackers-laptops',            // HERO 2 — Claude AI Hack Cambridge: hackers working on laptops (076)
      alt: '',
      large: { src: 'hero-2-hackers-laptops-2400.webp', width: 2400, height: 1600 },
      small: { src: 'hero-2-hackers-laptops-1200.webp', width: 1200, height: 800 },
      focus: { desktop: '15% 50%', tablet: '15% 50%', tabletPortrait: '47% 50%', mobile: '50% 50%' },
    },
    {
      id: 'elo-robot',                  // HERO 3 — the ELO robot demo (16:9; its full size is 1721px wide, so "large" is that)
      alt: '',
      large: { src: 'hero-3-elo-robot-1721.webp', width: 1721, height: 968 },
      small: { src: 'hero-3-elo-robot-1200.webp', width: 1200, height: 675 },
      focus: { desktop: '52% 30%', tablet: '52% 30%', mobile: '55% 30%' },
    },
    {
      id: 'workshop-presenter',         // HERO 4 — STEMM Haqqathon day 1, Shifa workshop: presenter at the front (001). full size 1224px wide
      alt: '',
      large: { src: 'hero-4-workshop-presenter-1224.webp', width: 1224, height: 646 },
      small: { src: 'hero-4-workshop-presenter-1200.webp', width: 1200, height: 633 },
      focus: { desktop: '55% 50%', tablet: '55% 50%', mobile: '50% 50%' },
    },
    {
      id: 'seated-audience',            // HERO 5 — KCL Tomorrow's Intelligence: seated crowd in the lecture theatre (141)
      alt: '',
      large: { src: 'hero-5-seated-audience-2400.webp', width: 2400, height: 1600 },
      small: { src: 'hero-5-seated-audience-1200.webp', width: 1200, height: 800 },
      focus: { desktop: '45% 50%', tablet: '45% 50%', mobile: '50% 70%' },
    },
    {
      id: 'hackathon-table',            // HERO 6 — Claude AI Hack Cambridge: hackers laughing round a table with laptops (009). 16:9, full size 2360px wide
      alt: '',
      large: { src: 'hero-6-hackathon-table-2360.webp', width: 2360, height: 1328 },
      small: { src: 'hero-6-hackathon-table-1200.webp', width: 1200, height: 675 },
      focus: { desktop: '80% 50%', tablet: '80% 50%', mobile: '25% 50%' },   // desktop / tablet: the woman on the right; phones: both faces
    },
  ],
};
