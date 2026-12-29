/* ============================================================
   mission — the photos on the laptop screen, in the order they play.
   add, remove or reorder entries here; the slideshow builds itself from this
   list (js/components/screen-slideshow.js), nothing else needs to change.
   the first one is also in index.html (the laptop's <img>), so it shows
   straight away and is what stays up with reduced motion: keep the two the same.

   fields, per photo:
     src       path to the image (webp, in assets/mission/)
     position  which part of the photo stays in view when the screen crops it
               (css object-position: 'x y', 50% 50% = the middle; lower y = keep
               more of the top, e.g. faces). the screen is wider (16:9) than the
               photos (3:2), so a little of the top and bottom is always cropped.
     width, height  the file's own size, so nothing shifts while it loads

   timing:
     hold   seconds each photo stays up before the next begins
     fade   seconds the crossfade takes (the next photo fades in over the last)
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.missionSlides = {
  hold: 5.5,
  fade: 1.1,
  slides: [
    { src: 'assets/mission/team%20pic.webp', position: '50% 50%', width: 1200, height: 729 },
    { src: 'assets/mission/mission%201.webp', position: '50% 30%', width: 1200, height: 800 },
    { src: 'assets/mission/mission%202.webp', position: '50% 35%', width: 1200, height: 800 },
    { src: 'assets/mission/mission%203.webp', position: '50% 30%', width: 720, height: 480 },
  ],
};
