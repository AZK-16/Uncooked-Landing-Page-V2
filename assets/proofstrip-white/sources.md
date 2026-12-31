# Proof strip (white): university logos for the dark cards

The 34 logos shown in the proof strip: white on transparent, on charcoal (#292929) cards. Prepared 31 December 2026 for a **private design preview**.

**Every logo here is a registered trade mark of its university. None has permission to be shown publicly.** The supplied README says: "do not imply endorsement or partnership without permission". A white version being supplied does not grant permission to use it on a commercial website. Before the strip goes live, get written permission from each university, or switch the cards to plain-text names: set `showLogos: false` in `js/content/universities.js`, or `useName: true` on a single entry.

## Where things are

- **Active files** (what the page loads): this folder, one `<slug>.webp` per university.
- **Originals**: `design-source/proof strip/University logos - white (34)/`, unchanged. One folder per university, each with `<University> - white.svg` and `<University> - white 4K.png`, plus the supplied `README.txt` (how the white versions were made, quality notes, usage) and the contact sheet. The page never requests anything from there.
- **Colour set** (the previous version, kept as a backup): `assets/proofstrip-colour/`, with its own `sources.md` covering sources, guidelines and permission status for 10 of these universities.
- **Order, names and sizing**: `js/content/universities.js`.

## How these files were made

From each 4K PNG (3840 px on the long edge, pure #FFFFFF on transparent; every opaque pixel was checked to be white):

1. **Trimmed** to the artwork's bounds: every pixel with any opacity is kept, so no visible element is cut. Only transparent margin is removed, mainly the University of Manchester (17% at the top) and LSE (about 6% all round). The clear space round each logo comes from the card's own padding (`--logo-card-pad`, `css/components/logo-card.css`).
2. **Resized** (Lanczos, never enlarged) so each file is 3× the largest size a card can show it at. That is the 160 px card on a wide screen; phones show 100 px cards at 3×, which needs less.
3. **Saved as lossless WebP**, colour pure white, alpha (the edges and cut-outs) exactly as resized. Each file was decoded again and checked: same size, identical alpha, white throughout.

No logo was redrawn, recoloured, distorted or cropped into its artwork. No CSS filter changes them on the site.

Total: **255 KB for all 34** (from 7.2 MB of 4K PNGs; the SVGs total 1.2 MB).

## Notes carried over from the supplied README

- **Lower-detail sources**: Loughborough University, City St George's, University of the Arts London, Aston University and London South Bank University were traced from each university's published raster artwork. They're fine at card size.
- **Manchester Metropolitan University**: only the coat of arms is published outside their staff brand portal, so that is what is shown, not their wordmark logo. Replace it if their brand team can supply the wordmark.
- **No per-logo source links**: the README says each comes from "each university's own published logo", but it doesn't record the page each one came from. Record them when asking for permission.

## To confirm before publishing

- Permission from every university (all 34).
- **University of Derby** is in this set, but it was removed from the strip on 30 December 2026 (see `assets/proofstrip-colour/sources.md`). Confirm it should be back. To drop it, delete its line in `js/content/universities.js`.
- The strip's heading says "70+ universities", and 34 logos are shown.
