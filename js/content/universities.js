/* ============================================================
   proof strip — the universities, in the order they appear.
   add, remove or reorder entries here; the carousel builds itself from this list
   (js/sections/proof-strip.js), nothing else needs to change.

   logo files: assets/proofstrip-white/ (white on transparent, for the dark
   cards: one lossless webp each, trimmed to the artwork and 3x the largest size
   a card shows it at). their sources, the 4K PNGs and SVGs and the README:
   design-source/proof strip/University logos - white (34)/. the earlier colour
   set is kept as a backup in assets/proofstrip-colour/ (sources.md there).
   every logo is a registered trade mark: none has permission to be shown
   publicly yet. this is a private design preview.

   fields, per university:
     name     the university's name: read out to screen readers (the moving cards
              aren't), and shown on the card when there's no logo
     logo     optional: path to its logo file. leave it out for a name card
     useName  optional: true shows the name instead of the logo, even if there is
              one (e.g. while permission for that logo isn't confirmed)
     ratio    the logo file's width ÷ height: sizes it before it loads, and evenly
              against the others (css/components/logo-card.css). left out, it's
              measured once the image loads
     scale    optional, default 1: grows or shrinks just this logo in its card, so
              it looks about as heavy as the others: up for a sparse crest or thin
              lettering, down for solid, dense artwork (e.g. 1.1, .9). it never
              grows past the card's padding, unless…
     max      optional, default 1: …this lets it reach that many times past the
              padded box, into the padding (e.g. 1.1 for a very wide wordmark, so
              it isn't a hairline; or a file with its own clear space built in)

   showLogos: false turns every card into a name card at once (e.g. to go live
   before any logo permission is confirmed).

   until the list has entries, the carousel shows `placeholders` empty cards.
   only add universities that are confirmed.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.universities = {
  showLogos: true,   // false: names only, no logos
  placeholders: 8,   // empty cards shown while the list below is empty
  // the order of the supplied set (its README). scales: set by eye on the real cards,
  // starting from each logo's ink density (how much of its box is filled); only where
  // they make a visible difference (a wide logo already at the card's width needs none)
  list: [
    { name: 'University of Oxford',                     logo: 'assets/proofstrip-white/oxford.webp',                  ratio: 208 / 209, scale: 1.25 },   // a sparse crest over small type: up
    { name: 'University of Cambridge',                  logo: 'assets/proofstrip-white/cambridge.webp',               ratio: 327 / 68 },
    { name: 'Imperial College London',                  logo: 'assets/proofstrip-white/imperial.webp',                ratio: 360 / 40, max: 1.1 },   // 9:1, the widest: may reach 10% into the padding, so it isn't a hairline
    { name: 'London School of Economics',               logo: 'assets/proofstrip-white/lse.webp',                     ratio: 327 / 74 },
    { name: 'University College London',                logo: 'assets/proofstrip-white/ucl.webp',                     ratio: 255 / 72, scale: 0.81 },   // solid, heavy letters: down
    { name: "King's College London",                    logo: 'assets/proofstrip-white/kings-college-london.webp',    ratio: 200 / 139 },
    { name: 'University of Warwick',                    logo: 'assets/proofstrip-white/warwick.webp',                 ratio: 205 / 136 },
    { name: 'University of Bristol',                    logo: 'assets/proofstrip-white/bristol.webp',                 ratio: 310 / 90 },
    { name: 'University of Bath',                       logo: 'assets/proofstrip-white/bath.webp',                    ratio: 274 / 93, scale: 0.96 },
    { name: 'University of Manchester',                 logo: 'assets/proofstrip-white/manchester.webp',              ratio: 327 / 114, scale: 1.21 },   // fine, light lettering: up
    { name: 'University of Nottingham',                 logo: 'assets/proofstrip-white/nottingham.webp',              ratio: 312 / 102, scale: 1.07 },
    { name: 'University of Exeter',                     logo: 'assets/proofstrip-white/exeter.webp',                  ratio: 309 / 105, scale: 1.08 },   // the round crest reads small: up
    { name: 'University of Glasgow',                    logo: 'assets/proofstrip-white/glasgow.webp',                 ratio: 299 / 93 },
    { name: 'University of Liverpool',                  logo: 'assets/proofstrip-white/liverpool.webp',               ratio: 327 / 83 },
    { name: 'University of Leicester',                  logo: 'assets/proofstrip-white/leicester.webp',               ratio: 327 / 87, scale: 1.05 },
    { name: 'Loughborough University',                  logo: 'assets/proofstrip-white/loughborough.webp',            ratio: 327 / 84 },
    { name: "City St George's, University of London",   logo: 'assets/proofstrip-white/city-st-georges.webp',         ratio: 139 / 217, scale: 1.04 },
    { name: 'Cardiff University',                       logo: 'assets/proofstrip-white/cardiff.webp',                 ratio: 192 / 163, scale: 1.06 },
    { name: 'University of the Arts London',            logo: 'assets/proofstrip-white/arts-london.webp',             ratio: 318 / 79, scale: 0.95 },
    { name: 'Northumbria University',                   logo: 'assets/proofstrip-white/northumbria.webp',             ratio: 311 / 84, scale: 0.97 },
    { name: 'Coventry University',                      logo: 'assets/proofstrip-white/coventry.webp',                ratio: 316 / 88 },
    { name: 'Northwestern University',                  logo: 'assets/proofstrip-white/northwestern.webp',            ratio: 360 / 45, max: 1.1 },   // 8:1: may reach 10% into the padding, like imperial
    { name: 'University of Massachusetts Amherst',      logo: 'assets/proofstrip-white/umass-amherst.webp',           ratio: 303 / 79, scale: 0.93 },
    { name: 'Durham University',                        logo: 'assets/proofstrip-white/durham.webp',                  ratio: 273 / 113, scale: 1.05 },
    { name: 'University of Birmingham',                 logo: 'assets/proofstrip-white/birmingham.webp',              ratio: 327 / 82 },
    { name: 'University of Sheffield',                  logo: 'assets/proofstrip-white/sheffield.webp',               ratio: 282 / 85, scale: 0.93 },
    { name: 'Queen Mary University of London',          logo: 'assets/proofstrip-white/queen-mary.webp',              ratio: 327 / 87, scale: 1.14 },   // thin lettering: up
    { name: 'Royal Holloway, University of London',     logo: 'assets/proofstrip-white/royal-holloway.webp',          ratio: 262 / 133, scale: 1.12 },   // small type beside the crest: up
    { name: 'Aston University',                         logo: 'assets/proofstrip-white/aston.webp',                   ratio: 258 / 108 },
    { name: 'Manchester Metropolitan University',       logo: 'assets/proofstrip-white/manchester-metropolitan.webp', ratio: 130 / 173, scale: 0.9 },   // a dense coat of arms (their only public artwork, not the wordmark): down
    { name: 'University of Derby',                      logo: 'assets/proofstrip-white/derby.webp',                   ratio: 327 / 67 },
    { name: 'University of Hertfordshire',              logo: 'assets/proofstrip-white/hertfordshire.webp',           ratio: 327 / 58 },
    { name: 'London South Bank University',             logo: 'assets/proofstrip-white/london-south-bank.webp',       ratio: 239 / 71, scale: 0.78 },   // solid, bold letters: down
    { name: 'University of Waterloo',                   logo: 'assets/proofstrip-white/waterloo.webp',                ratio: 327 / 74 },
  ],
};
