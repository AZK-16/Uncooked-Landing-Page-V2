# Vendored third-party files

The site is plain static HTML/CSS/JS with no build step. Third-party browser
code is copied into this folder and committed, so the deployed site never
needs `node_modules/` (which is git-ignored). Any static host can serve the
repository as-is, and this folder, including the licence files, is deployed
with the site.

npm (`package.json` + `package-lock.json`) is only used by developers to
fetch and update these files. It is not needed to view or deploy the site.

Everything in this folder is third-party material under its own licence. It
is kept separate from Uncooked's own code and is **not** covered by
Uncooked's licensing or ownership. Uncooked's code is not open-source licensed
(`package.json` → `"license": "UNLICENSED"`, `"private": true`).

## Contents

| File | What it is |
| --- | --- |
| `rough-notation.iife.js` | [Rough Notation](https://github.com/rough-stuff/rough-notation) **0.5.1**, the unmodified `lib/rough-notation.iife.js` from the npm package. Defines a global `RoughNotation`. |
| `rough-notation.LICENSE.txt` | Full MIT licence for Rough Notation, © 2020 Preet Shihn. |
| `roughjs.LICENSE.txt` | Full MIT licence for [Rough.js](https://github.com/rough-stuff/rough), © 2019 Preet Shihn. Parts of Rough.js are bundled inside `rough-notation.iife.js`. |

SHA-256 of `rough-notation.iife.js` (0.5.1):
`f90aa0090e361ff48694b74e0319e109856decb3e757c280dfe25e3607f35fac`

## Licences and what is bundled

| Component | Version | Licence | Copyright | Where its code lives |
| --- | --- | --- | --- | --- |
| rough-notation | 0.5.1 (pinned in `package-lock.json`) | MIT | © 2020 Preet Shihn | `rough-notation.iife.js` |
| roughjs | 4.x (bundled at rough-notation's build time; declared `^4.3.1`) | MIT | © 2019 Preet Shihn | inside `rough-notation.iife.js` (its `renderer` and `math` modules) |

Checked for 0.5.1 (December 2026):

- Both licence files match the official upstream text exactly:
  - [rough-notation LICENSE](https://github.com/rough-stuff/rough-notation/blob/master/LICENSE)
  - [rough.js LICENSE](https://github.com/rough-stuff/rough/blob/master/LICENSE)
- Rough Notation imports only `line`, `rectangle`, `ellipse`, `linearPath`
  (`roughjs/bin/renderer`) and `randomSeed` (`roughjs/bin/math`).
- Rough.js's own dependencies (`path-data-parser`, `points-on-curve`,
  `points-on-path`) are not reachable from those imports. They are absent from
  the bundle, so they need no notice.
- The bundle is minified and carries no licence comments of its own. That is
  why the licence files sit next to it.

MIT allows commercial use, copying and modification, on condition that the
copyright notice and licence text are included with all copies or substantial
portions. The site meets that condition by deploying the two licence files
alongside the code. No visible on-page attribution is required.

## Where it is used

- `index.html` loads `assets/vendor/rough-notation.iife.js` with a plain
  `<script>` tag, before `js/sections/belief.js`.
- `js/sections/belief.js` (blocks 3 and 4) calls `RoughNotation.annotate(...)`
  for the "cooked" underline and the optional body-copy marks.

The IIFE build is used on purpose. The package's ES-module build imports
`roughjs` by bare name, which only works with a bundler. The IIFE build is
self-contained.

## Updating Rough Notation

```sh
npm install rough-notation@latest   # or a specific version, e.g. rough-notation@0.5.1
npm run vendor:rough-notation       # copies the IIFE build + its LICENSE (.txt) into assets/vendor/
```

Then:

1. Update the version number and SHA-256 in this file
   (`shasum -a 256 assets/vendor/rough-notation.iife.js`) and in the comment
   above the `<script>` tag in `index.html`.
2. Check the new release notes for breaking changes to `annotate()` options
   and update `js/sections/belief.js` if needed.
3. Re-check what the new bundle contains. Look at rough-notation's
   `package.json` and its `lib/*.js` imports. For every third-party package
   whose code ends up in the IIFE file, make sure its licence is in this
   folder as `<package>.LICENSE.txt`, copied from the official repository or
   npm package. Update both tables above.
4. Open `index.html` and scroll to the "our belief" section. The "cooked"
   underline should draw once when the word comes into view.
5. Commit `assets/vendor/`, `package.json` and `package-lock.json` together.

To check the vendored file matches the installed package at any time:

```sh
cmp node_modules/rough-notation/lib/rough-notation.iife.js assets/vendor/rough-notation.iife.js
```
