/* ============================================================
   proof strip — the universities, in the order they appear.
   add, remove or reorder entries here; the carousel builds itself from this list
   (js/sections/proof-strip.js), nothing else needs to change.

   logo files: assets/proofstrip-colour/ (sources, guidelines and the permission
   still needed for each: assets/proofstrip-colour/sources.md). every logo is a
   registered trade mark: none has permission to be shown publicly yet. this is a
   private design preview.

   fields, per university:
     name     the university's name: read out to screen readers (the moving cards
              aren't), and shown on the card when there's no logo
     logo     optional: path to its logo file. leave it out for a name card
     useName  optional: true shows the name instead of the logo, even if there is
              one (e.g. while permission for that logo isn't confirmed)
     ratio    the logo file's width ÷ height: sizes it before it loads, and evenly
              against the others (css/components/logo-card.css). left out, it's
              measured once the image loads
     scale    optional, default 1: grows or shrinks just this logo in its card, for
              one that still looks too small or too big next to the others (e.g.
              1.1, .9). it never grows past the card's padding, unless…
     max      optional, default 1: …the file has its clear space built in (a
              transparent margin round the artwork): then it may reach this many
              times past the padded box, so the artwork itself still stops there
              (e.g. Waterloo's file is 27% margin: scale and max 1.37)

   showLogos: false turns every card into a name card at once (e.g. to go live
   before any logo permission is confirmed).

   until the list has entries, the carousel shows `placeholders` empty cards.
   only add universities that are confirmed.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.universities = {
  showLogos: true,   // false: names only, no logos
  placeholders: 8,   // empty cards shown while the list below is empty
  // the name cards (no logo) are spread out: two logos between each, round the loop too
  list: [
    { name: 'Durham University',                    logo: 'assets/proofstrip-colour/durham-colour.svg',                 ratio: 240 / 99 },
    { name: 'University of Oxford' },               // a name card
    { name: 'University of Birmingham',             logo: 'assets/proofstrip-colour/birmingham-colour.svg',             ratio: 280 / 92 },
    { name: 'University of Sheffield',              logo: 'assets/proofstrip-colour/sheffield-colour.svg',              ratio: 497 / 199.8 },
    { name: 'Queen Mary University of London' },    // no current colour logo could be sourced: a name card
    { name: 'Royal Holloway, University of London', logo: 'assets/proofstrip-colour/royal-holloway-colour.webp',       ratio: 320 / 160, scale: .9 },   // a solid block: a touch smaller to match the others' weight
    { name: 'Aston University',                     logo: 'assets/proofstrip-colour/aston-colour.webp',                ratio: 600 / 252 },
    { name: 'University of Cambridge' },            // a name card
    { name: 'Manchester Metropolitan University',   logo: 'assets/proofstrip-colour/manchester-metropolitan-black.svg', ratio: 424 / 151 },
    { name: 'University of Hertfordshire',          logo: 'assets/proofstrip-colour/hertfordshire-black.svg',           ratio: 509 / 97.3 },
    { name: "King's College London" },              // a name card
    { name: 'London South Bank University',         logo: 'assets/proofstrip-colour/london-south-bank-black.webp',     ratio: 600 / 215 },
    { name: 'University of Waterloo',               logo: 'assets/proofstrip-colour/waterloo-colour.webp',             ratio: 600 / 241, scale: 1.37, max: 1.37 },   // its official clear space is built into the file
  ],
};
