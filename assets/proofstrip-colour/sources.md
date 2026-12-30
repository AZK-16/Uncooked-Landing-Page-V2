# Proof strip (colour): university logo sources

Prepared 30 December 2026 for a **private local design preview** of the proof strip, where logos show in their original colours on off-white (#F5F5F5) cards.

**Every logo here is a registered trade mark of its university. None has permission to be shown publicly.** Showing the logos in their original colours, or adding the non-affiliation disclaimer under the strip, does not grant permission to reproduce them. Before the strip goes live, either get written permission from each university or switch the cards to plain-text names: set `showLogos: false` in `js/content/universities.js`, or `useName: true` on a single entry.

The original collection, with white, reversed and black versions for a dark strip, is in `assets/proofstrip/` (see its `sources.md`). That folder is unchanged.

## How the files were prepared

- **Official**: downloaded from the university's own website or brand download pack, exactly as served.
- **Secondary**: the university's site blocks automated requests, so the file comes from Wikipedia or Wikimedia Commons, where the file page credits the university's own site or brand material. Replace these with files supplied by the university when permission is requested.
- **Reused**: copied or converted from `assets/proofstrip/`. The originals there are untouched.
- No logo was redrawn, recoloured, cropped, traced or AI-generated, and no CSS filter changes their colours on the site.
- SVGs are byte-for-byte as served. Every SVG was scanned and none contains scripts, event handlers, `foreignObject`, external references, `@import` or embedded images.
- PNGs were converted to **lossless WebP**, with transparency kept. Files wider than 600 px were first scaled down proportionally to 600 px wide, which is ample for a 160 px card at 3×. After conversion every visible pixel matches the scaled image exactly.
- No site that blocked automated requests (HTTP 403) was worked around.

## Summary

| # | University | File | Colours | Source | Permission |
|---|---|---|---|---|---|
| 1 | Durham University | `durham-colour.svg` | purple crest, navy type | secondary | Required / unclear |
| 2 | University of Birmingham | `birmingham-colour.svg` | full-colour crest, black type | official | Unclear |
| 3 | University of Sheffield | `sheffield-colour.svg` | violet | official (reused) | Required / unclear |
| 4 | Queen Mary University of London | — | — | **missing**: shown as a name card | Required (approval) |
| 5 | Royal Holloway, University of London | `royal-holloway-colour.webp` | orange and charcoal block | official (reused), **low-res** | Required (on request) |
| 6 | Aston University | `aston-colour.webp` | purple and black | secondary (reused) | Unclear |
| 7 | Manchester Metropolitan University | `manchester-metropolitan-black.svg` | black (one-colour logo) | official | Required (register) |
| 8 | University of Hertfordshire | `hertfordshire-black.svg` | black (one-colour logo) | secondary (reused) | Unclear |
| 9 | London South Bank University | `london-south-bank-black.webp` | black (one-colour logo) | secondary (reused) | Unclear |
| 10 | University of Waterloo | `waterloo-colour.webp` | black type, gold and red shield | official (brand pack) | Unclear |

"Required" means the university's own pages say third parties need permission. "Unclear" means no public third-party policy was found. **Treat every one as permission required**: they are all registered trade marks.

**Name cards (text only, no logo)**: Queen Mary (no current colour logo found), plus the University of Oxford, the University of Cambridge and King's College London, which were added as names by choice. Their logos were not sourced for this folder. The University of Derby was removed from the strip on 30 December 2026.

## Per university

### 1. Durham University: secondary
- **File**: `durham-colour.svg`, 240 × 99 (ratio 2.42). Purple (#68246D) crest, navy type.
- **Source**: https://en.wikipedia.org/wiki/File:Durham_University_logo.svg, credited "The logo is from the following website: https://www.dur.ac.uk" (fair use). Its artwork and size match the official white logo (`assets/proofstrip/durham-white.svg`, from durham.ac.uk). durham.ac.uk now blocks automated requests (403).
- **Guidelines**: no public third-party policy found. The logo is a registered trade mark: https://dur.ac.uk/about-us/trading-name
- **Permission**: treat as required. Ask Durham's marketing and communications team for the official colour file and permission.

### 2. University of Birmingham: official
- **File**: `birmingham-colour.svg`, 280 × 92 (ratio 3.04). The official "light" version for light backgrounds: full-colour crest, black type. At 128 KB it is the heaviest file.
- **Source**: https://www.birmingham.ac.uk/Images/logos/uob/uob-uk-logo-light.svg
- **Guidelines**: https://brand.birmingham.ac.uk/faq/ · https://brand.birmingham.ac.uk/essentials
- **Permission**: unclear. External access goes through the Brand Team.

### 3. University of Sheffield: official (reused)
- **File**: `sheffield-colour.svg`, 497 × 199.8 (ratio 2.49). Violet, copied unchanged from `assets/proofstrip/`.
- **Source**: https://sheffield.ac.uk/themes/custom/uos_public/images/logos/uos-crest.svg
- **Guidelines**: https://sheffield.ac.uk/brand-toolkit/logo · https://sheffield.ac.uk/brand-toolkit/downloads ("only our violet, midnight black or white logo should be used")
- **Permission**: unclear. Contact marketing@sheffield.ac.uk.

### 4. Queen Mary University of London: missing (name card)
- **File**: none, so the card shows the name.
- **Why**:
  - qmul.ac.uk serves only the white-on-dark logo (`/media/ow-assets/assets/icons/Queen-Mary_Est_1785_RGB_White_Dark-Yellow-3.png`, in `assets/proofstrip/`). It doesn't show on an off-white card.
  - Wikipedia's colour SVG comes from a 2019 prospectus and predates the current "Est. 1785" logo, so it was rejected as out of date.
  - No colour version is linked from the public brand pages.
- **Guidelines**: https://www.qmul.ac.uk/htdocs/external-relations/our-support/content-brand-and-design/brand-toolkit/logos · https://qmul.ac.uk/our-brand
- **Permission**: required. Logos must not be passed to third parties without the Content and Brand team's permission, and work showing them needs approval before publishing (content@qmul.ac.uk). Ask them for the current colour logo.

### 5. Royal Holloway, University of London: official (reused), low resolution
- **File**: `royal-holloway-colour.webp`, 320 × 160 (ratio 2.0). An orange and charcoal block, converted losslessly from `assets/proofstrip/royal-holloway-colour.png`. The logo is a solid box with no transparent areas, so the WebP has no alpha channel. At **320 px** it is the lowest-resolution logo here: slightly soft on 3× screens.
- **Source**: https://www.royalholloway.ac.uk/images/logoRoyalHolloway2x.png
- **Guidelines**: https://www.royalholloway.ac.uk/about-us/our-brand/logo/
- **Permission**: external partners request the logo through the brand page. Ask for a vector file.

### 6. Aston University: secondary (reused)
- **File**: `aston-colour.webp`, 600 × 252 (ratio 2.38). Purple and black, from `assets/proofstrip/aston-colour.png` (2322 × 975), scaled down and converted losslessly.
- **Source**: https://commons.wikimedia.org/wiki/File:AU_Birmingham_logo_Purple_RGB.png (cites aston.ac.uk, which blocks automated requests).
- **Guidelines**: none found publicly.
- **Permission**: unclear. Contact Aston's marketing team.

### 7. Manchester Metropolitan University: official
- **File**: `manchester-metropolitan-black.svg`, viewBox 424 × 151 (ratio 2.81).
- **Source**: the inline header logo on https://www.mmu.ac.uk/ (`<svg class="site-header-svg-logo">`), saved exactly as served.
- **Colour**: MMU's logo is one colour. The file is drawn in `currentColor`, which renders **black** in an `<img>`, the logo's own colour on a light background. It is not recoloured.
- **Guidelines**: https://www.mmu.ac.uk/brand/working-in-partnership/
- **Permission**: required. The Brand team approves partner use and keeps a register of third parties. Partners get the files and terms from MMU's logo platform.

### 8. University of Hertfordshire: secondary (reused)
- **File**: `hertfordshire-black.svg`, viewBox 509 × 97.3 (ratio 5.23). The 2019 logo, copied unchanged from `assets/proofstrip/`. The University's logo is shown in black or white, with no colour version found, so black is its colour on a light background.
- **Source**: https://en.wikipedia.org/wiki/File:University_of_Hertfordshire_Logo_2019.svg (credited to the University's marketing department). herts.ac.uk and brand.herts.ac.uk block automated requests (403).
- **Guidelines**: https://brand.herts.ac.uk/brand-toolkit/our-logos
- **Permission**: unclear. Confirm the logo is current and ask for the official file.

### 9. London South Bank University: secondary (reused)
- **File**: `london-south-bank-black.webp`, 600 × 215 (ratio 2.79). The 2020 logo in black, from `assets/proofstrip/london-south-bank-black.png` (750 × 269), scaled down and converted losslessly. No colour version was found.
- **Source**: https://commons.wikimedia.org/wiki/File:LSBU2020logo.png (cites lsbu.ac.uk, which blocks automated requests (403)).
- **Guidelines**: none found publicly.
- **Permission**: unclear. Ask for the official file and permission.

### 10. University of Waterloo: official (brand pack)
- **File**: `waterloo-colour.webp`, 600 × 241 (ratio 2.49). The official horizontal full-colour logo, from `UniversityOfWaterloo_logo_horiz_rgb.png` (1050 × 421, transparent), scaled down and converted losslessly.
- **Source**: https://uwaterloo.ca/brand/sites/ca.brand/files/universityofwaterloo_logo_horiz_colour.zip, linked from https://uwaterloo.ca/brand/uw-logos/university-logos/all
- **Clear space**: the file includes Waterloo's required clear space, about 27% of its width as transparent margin, so the card lets it reach into its padding (`scale: 1.37, max: 1.37` in `js/content/universities.js`). The artwork itself still stops at the padding.
- **Guidelines**: https://uwaterloo.ca/brand-guidelines/visual-identity/logo-system. The pack readme says these are approved versions and "you may not alter the logos in any way".
- **Permission**: unclear for external parties. Contact Waterloo's University Relations or Creative Services, and ask for an SVG.

## Still to do before going live

1. Get written permission from all 10 universities with logos here, or show names instead (`showLogos: false`).
2. Replace the **secondary** files (Durham, Aston, Hertfordshire, London South Bank) with files supplied by each university.
3. Get the **missing** colour logo for Queen Mary (the current "Est. 1785" logo), or keep it as a name card. Oxford, Cambridge and King's College London are shown as names. If their logos are wanted later, they need permission too: see `assets/proofstrip/sources.md`.
4. Ask for **vector** files for the low-resolution or raster logos: Royal Holloway (320 px), Aston, London South Bank and Waterloo.
5. Check each university's clear-space and minimum-size rules against the cards. Smallest render: a 100 px card on phones, where a wide logo is about 74 px across.
