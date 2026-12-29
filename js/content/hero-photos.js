/* ============================================================
   hero — the event photos for the split hero's photo region (hero-pixel-reveal).
   the one place to list them, their files and where each one is cropped.
   used by the hero's pixel reveal (js/components/pixel-reveal.js): data-photo on
   the hero's photo region names which one shows (by id).

   in order: HERO 1–4 (the order they're listed in below).

   the files: assets/hero/pixel-reveal/ — full, uncropped landscape photos
   (3:2, and 16:9 for the robot), webp, each in two widths:
     large   for big and high-density screens (the desktop photo region is
             about 600–830 css px wide and the full screen height)
     small   for phones and standard screens
   their sources (figma svg exports with the original photos inside):
   design-source/hero/hero imgs NEW/HERO 1–4 *.svg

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
      id: 'hijabs',                     // HERO 1 — OCF x Uncooked London mixer: two attendees talking (DSC09935)
      alt: '',
      large: { src: 'hero-1-hijabs-2400.webp', width: 2400, height: 1600 },
      small: { src: 'hero-1-hijabs-1200.webp', width: 1200, height: 800 },
      focus: { desktop: '52% 40%', tablet: '48% 40%', tabletPortrait: '62% 40%', mobile: '50% 40%' },
    },
    {
      id: 'three-attendees',            // HERO 2 — OCF x Uncooked London mixer: three attendees in conversation (DSC09903)
      alt: '',
      large: { src: 'hero-2-three-attendees-2400.webp', width: 2400, height: 1600 },
      small: { src: 'hero-2-three-attendees-1200.webp', width: 1200, height: 800 },
      focus: { desktop: '56% 35%', tablet: '55% 35%', mobile: '50% 35%' },
    },
    {
      id: 'elo-robot',                  // HERO 3 — the ELO robot demo (16:9; its full size is 1721px wide, so "large" is that)
      alt: '',
      large: { src: 'hero-3-elo-robot-1721.webp', width: 1721, height: 968 },
      small: { src: 'hero-3-elo-robot-1200.webp', width: 1200, height: 675 },
      focus: { desktop: '52% 30%', tablet: '52% 30%', mobile: '55% 30%' },
    },
    {
      id: 'gesturing',                  // HERO 4 — OCF x Uncooked London mixer: attendee gesturing mid-conversation (DSC09886)
      alt: '',
      large: { src: 'hero-4-gesturing-2400.webp', width: 2400, height: 1600 },
      small: { src: 'hero-4-gesturing-1200.webp', width: 1200, height: 800 },
      focus: { desktop: '52% 35%', tablet: '54% 35%', mobile: '50% 35%' },
    },
  ],
};
