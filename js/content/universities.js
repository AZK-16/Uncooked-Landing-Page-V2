/* ============================================================
   proof strip — the universities, in the order they appear.
   the one place to add, remove or reorder them: each entry becomes one card
   (window.LogoCard, js/components/logo-card.js) and the carousel builds and
   loops itself from this list (js/sections/proof-strip.js). no markup to copy.

   logo files: logoDir below (assets/proofstrip-white/: white on transparent,
   for the dark cards; one lossless webp each, trimmed to the artwork and 3x
   the largest size a card shows it at). their sources, the 4K PNGs and SVGs
   and the README: design-source/proof strip/University logos - white (34)/.
   the earlier colour set is kept as a backup in assets/proofstrip-colour/
   (sources.md there; give those entries their full path).
   every logo is a registered trade mark: none has permission to be shown
   publicly yet. this is a private design preview.

   fields, per university:
     name     the university's name: read out to screen readers (the moving cards
              aren't), and shown on the card when there's no logo
     logo     optional: its file, in logoDir (or a full path). leave it out for a
              name card
     useName  optional: true shows the name instead of the logo, even if there is
              one (e.g. while permission for that logo isn't confirmed)
     ratio    the logo file's width ÷ height (its pixel size): sizes it before it
              loads, so nothing shifts, and evenly against the others
              (css/components/logo-card.css). left out, it's measured once the
              image loads. a new file: put its own pixel size here
     scale    optional, default 1: grows or shrinks just this logo in its card, so
              it looks about as heavy as the others: up for a sparse crest or thin
              lettering, down for solid, dense artwork (e.g. 1.1, .9). it never
              grows past the card's padding, unless…
     max      optional, default 1: …this lets it reach that many times past the
              padded box, into the padding (e.g. 1.1 for a very wide wordmark, so
              it isn't a hairline)
   the comment after each entry is only a note: its group (Russell Group, other
   UK, international), its region, and why it has a scale, if it does.

   the order is fixed and deliberately mixed (not shuffled on load). it loops, so
   the last card is followed by the first, and these hold across that join too:
     - Russell Group and other universities mostly alternate (never three of one
       in a row), and any 8 cards in a row hold 3–5 from the Russell Group
     - the three international universities are 11–12 cards apart
     - the best known (Oxford, Cambridge, Imperial, LSE, UCL) are 6+ apart, and
       none opens the row
     - London and the Midlands (8 each) are never closer than 3 apart, and no two
       neighbours share a region
     - two very wide wordmarks, or two tall crests, are never side by side
   adding one: slot it in where it keeps to those (e.g. a Russell Group
   university between two others, away from its own region).

   showLogos: false turns every card into a name card at once (e.g. to go live
   before any logo permission is confirmed).

   until the list has entries, the carousel shows `placeholders` empty cards.
   only add universities that are confirmed.
   ============================================================ */

window.UNCOOKED_CONTENT = window.UNCOOKED_CONTENT || {};

window.UNCOOKED_CONTENT.universities = {
  showLogos: true,                        // false: names only, no logos
  placeholders: 8,                        // empty cards shown while the list below is empty
  logoDir: 'assets/proofstrip-white/',    // where the logo files are (an entry's logo is a file name in here)
  list: [
    { name: 'University of Waterloo',                 logo: 'waterloo.webp',                ratio: 327 / 74 },                    // international · Canada
    { name: "King's College London",                  logo: 'kings-college-london.webp',    ratio: 200 / 139 },                   // Russell Group · London
    { name: 'University of Bath',                     logo: 'bath.webp',                    ratio: 274 / 93, scale: 0.96 },       // UK · south-west
    { name: 'University of Warwick',                  logo: 'warwick.webp',                 ratio: 205 / 136 },                   // Russell Group · Midlands
    { name: 'University of Hertfordshire',            logo: 'hertfordshire.webp',           ratio: 327 / 58 },                    // UK · east
    { name: 'University College London',              logo: 'ucl.webp',                     ratio: 255 / 72, scale: 0.81 },       // Russell Group · London · solid, heavy letters: down
    { name: 'Northumbria University',                 logo: 'northumbria.webp',             ratio: 311 / 84, scale: 0.97 },       // UK · north-east
    { name: 'University of Glasgow',                  logo: 'glasgow.webp',                 ratio: 299 / 93 },                    // Russell Group · Scotland
    { name: 'Aston University',                       logo: 'aston.webp',                   ratio: 258 / 108 },                   // UK · Midlands
    { name: 'Queen Mary University of London',        logo: 'queen-mary.webp',              ratio: 327 / 87, scale: 1.14 },       // Russell Group · London · thin lettering: up
    { name: 'Manchester Metropolitan University',     logo: 'manchester-metropolitan.webp', ratio: 130 / 173, scale: 0.9 },       // UK · north-west · a dense coat of arms (their only public artwork, not the wordmark): down
    { name: 'University of Birmingham',               logo: 'birmingham.webp',              ratio: 327 / 82 },                    // Russell Group · Midlands
    { name: 'University of Massachusetts Amherst',    logo: 'umass-amherst.webp',           ratio: 303 / 79, scale: 0.93 },       // international · USA
    { name: 'University of Bristol',                  logo: 'bristol.webp',                 ratio: 310 / 90 },                    // Russell Group · south-west
    { name: 'Coventry University',                    logo: 'coventry.webp',                ratio: 316 / 88 },                    // UK · Midlands
    { name: 'Imperial College London',                logo: 'imperial.webp',                ratio: 360 / 40, max: 1.1 },          // Russell Group · London · 9:1, the widest: may reach 10% into the padding, so it isn't a hairline
    { name: 'Royal Holloway, University of London',   logo: 'royal-holloway.webp',          ratio: 262 / 133, scale: 1.12 },      // UK · south-east · small type beside the crest: up
    { name: 'University of Sheffield',                logo: 'sheffield.webp',               ratio: 282 / 85, scale: 0.93 },       // Russell Group · Yorkshire
    { name: 'London South Bank University',           logo: 'london-south-bank.webp',       ratio: 239 / 71, scale: 0.78 },       // UK · London · solid, bold letters: down
    { name: 'University of Liverpool',                logo: 'liverpool.webp',               ratio: 327 / 83 },                    // Russell Group · north-west
    { name: 'University of Leicester',                logo: 'leicester.webp',               ratio: 327 / 87, scale: 1.05 },       // UK · Midlands
    { name: 'London School of Economics',             logo: 'lse.webp',                     ratio: 327 / 74 },                    // Russell Group · London
    { name: 'University of Exeter',                   logo: 'exeter.webp',                  ratio: 309 / 105, scale: 1.08 },      // Russell Group · south-west · the round crest reads small: up
    { name: 'Northwestern University',                logo: 'northwestern.webp',            ratio: 360 / 45, max: 1.1 },          // international · USA · 8:1: may reach 10% into the padding, like imperial
    { name: 'University of Nottingham',               logo: 'nottingham.webp',              ratio: 312 / 102, scale: 1.07 },      // Russell Group · Midlands
    { name: 'University of the Arts London',          logo: 'arts-london.webp',             ratio: 318 / 79, scale: 0.95 },       // UK · London
    { name: 'Cardiff University',                     logo: 'cardiff.webp',                 ratio: 192 / 163, scale: 1.06 },      // Russell Group · Wales
    { name: 'University of Cambridge',                logo: 'cambridge.webp',               ratio: 327 / 68 },                    // Russell Group · east
    { name: 'Loughborough University',                logo: 'loughborough.webp',            ratio: 327 / 84 },                    // UK · Midlands
    { name: 'University of Manchester',               logo: 'manchester.webp',              ratio: 327 / 114, scale: 1.21 },      // Russell Group · north-west · fine, light lettering: up
    { name: "City St George's, University of London", logo: 'city-st-georges.webp',         ratio: 139 / 217, scale: 1.04 },      // UK · London
    { name: 'Durham University',                      logo: 'durham.webp',                  ratio: 273 / 113, scale: 1.05 },      // Russell Group · north-east
    { name: 'University of Derby',                    logo: 'derby.webp',                   ratio: 327 / 67 },                    // UK · Midlands
    { name: 'University of Oxford',                   logo: 'oxford.webp',                  ratio: 208 / 209, scale: 1.25 },      // Russell Group · south-east · a sparse crest over small type: up
  ],
};
