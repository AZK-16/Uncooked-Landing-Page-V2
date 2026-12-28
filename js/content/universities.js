/* ============================================================
   proof strip — the university logos, in the order they appear.
   add, remove or reorder entries here; the carousel builds itself from this list
   (js/sections/proof-strip.js), nothing else needs to change.

   fields, per university:
     name   the university's name: read out to screen readers (the moving logos aren't)
     logo   path to a local image, e.g. 'assets/universities/imperial.svg'
     scale  optional, default 1: grows or shrinks just this logo inside its card,
            for logos that look too small or too big next to the others (e.g. 1.15, .85)

   example:
     { name: 'Imperial College London', logo: 'assets/universities/imperial.svg', scale: .9 },

   until the list has entries, the carousel shows `placeholders` empty cards.
   only add universities (and logos) that are confirmed.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.universities = {
  placeholders: 8,   // empty cards shown while the list below is empty
  list: [],
};
