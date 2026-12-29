/* =========================================================================
   pixel reveal — draws a photo through a mask of square pixels on a canvas.
   markup + styles: css/components/pixel-reveal.css
   the patterns' shapes: js/content/pixel-patterns.js
   the photos (files and focal points): js/content/hero-photos.js

   for each [data-pixel-reveal] element:
     1. works out the grid: square cells sized from the pattern's `cell` and the
        area being drawn on (the frame plus its bleed), fitted exactly to the
        edge's length
     2. builds the pattern as plain data, one value per cell (1 = photo, 0 =
        background): the stepped edge (random, or drawn), detached pixels,
        cutouts, drawn marks, then the hand-placed cells. it's seeded, so the same settings and grid always
        give the same pattern
     3. leaves out cells near the protected elements, and cells the photo
        doesn't fully cover
     4. draws the photo once, cropped to the frame (cover, at the photo's focal
        point), clipped to the cells. every cell's edges sit on whole device
        pixels, so neighbouring cells meet with no gap or seam.
   it redraws when the size changes (a new grid, the same seed) and once the
   fonts have loaded (the text, and so the protected area, can change size).

   nothing moves yet. the cells are kept as data (el.pixelReveal.cells) so a
   later version can fade or switch them one by one and redraw.
   if the canvas can't be used, or the photo fails, the plain <img> stays.
   ========================================================================= */

(() => {
'use strict';

const hosts = [...document.querySelectorAll('[data-pixel-reveal]')];
if (!hosts.length) return;

const CONTENT  = window.UNCOOKED_CONTENT || {};
const PATTERNS = CONTENT.pixelPatterns || {};
const PHOTOS   = CONTENT.heroPhotos || null;

/* the layouts, matching the hero's css breakpoints (css/sections/hero.css):
   'mobile' is the stacked layout, which the hero uses up to 780px wide */
const LAYOUTS = [
  ['mobile', window.matchMedia('(max-width: 780px)')],
  ['tablet', window.matchMedia('(max-width: 1100px)')],
  ['desktop', null],
];
const layoutNow = () => LAYOUTS.find(([, mq]) => !mq || mq.matches)[0];
const PORTRAIT = window.matchMedia('(orientation: portrait)');

/* what a pattern leaves out falls back to these */
const DEFAULTS = {
  edge: 'vertical', relativeTo: 'container',
  cell: { min: 16, size: 2, max: 32 },
  position: 0.6, diagonal: 0.2, maxAngle: null, steps: null, depth: 2, irregularity: 0.6, cluster: [2, 4],
  detached: { count: 0, distance: [2, 3], pairs: 0, along: [0, 1] },
  cutouts: { count: 0, inset: [1, 2], along: [0, 1] },
  marks: [], protect: 1, seed: 1, add: [], remove: [],
};

const isObj = v => v && typeof v === 'object' && !Array.isArray(v);
const merge = (base, over) => {
  const out = { ...base };
  for (const [k, v] of Object.entries(over || {})) out[k] = isObj(v) && isObj(base[k]) ? { ...base[k], ...v } : v;
  return out;
};

/* a layout's settings: desktop, then tablet's changes, then mobile's.
   hand-placed cells (add / remove) belong to their own layout only */
function settingsFor(pattern, layout) {
  const order = ['desktop', 'tablet', 'mobile'];
  let s = DEFAULTS;
  for (const name of order.slice(0, order.indexOf(layout) + 1)) {
    s = merge({ ...s, add: [], remove: [] }, pattern[name]);
  }
  return s;
}

/* a small seeded random number generator (mulberry32): the same seed, the same numbers */
function seeded(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (rand, [lo, hi]) => lo + Math.floor(rand() * (hi - lo + 1));

/* ---- the pattern, as data ----
   worked out along the edge (i: 0 → N-1) and across it (j: 0 → M-1, towards
   the photo). lineAt(t) = where the straight line crosses, in cells across,
   t of the way along. vertical: whether the edge runs top to bottom (for the
   marks' shapes, which are drawn as they look on screen).
   returns the cells (1 = photo) and the edge itself. */
function buildPattern(s, N, M, lineAt, vertical) {
  const rand = seeded(s.seed);
  const cells = new Uint8Array(N * M);
  const inGrid = (i, j) => i >= 0 && i < N && j >= 0 && j < M;
  const get = (i, j) => (inGrid(i, j) ? cells[i * M + j] : 0);
  const put = (i, j, v) => { if (inGrid(i, j)) cells[i * M + j] = v; };
  const around = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

  // 1. the edge. drawn (`steps`): each step's share of the length, set its own number
  //    of cells off the line. otherwise random: steps of `cluster` cells, each set off
  //    the line by up to depth × irregularity
  const edge = new Int32Array(N);
  if (Array.isArray(s.steps) && s.steps.length) {
    const total = s.steps.reduce((sum, [len]) => sum + len, 0);
    let done = 0, i = 0;
    for (const [len, off] of s.steps) {
      const end = Math.round(((done + len) / total) * N);
      if (end > i) edge.fill(Math.round(lineAt((done + len / 2) / total) + off), i, end);
      i = Math.max(i, end);
      done += len;
    }
  } else {
    let last = NaN;
    for (let i = 0; i < N;) {
      const len = Math.min(N - i, between(rand, s.cluster));
      let e = Math.round(lineAt((i + len / 2) / N) + (rand() * 2 - 1) * s.depth * s.irregularity);
      if (e === last) e += rand() < 0.5 ? -1 : 1;          // every step is a real step
      edge.fill(e, i, i + len);
      last = e;
      i += len;
    }
  }
  for (let i = 0; i < N; i++) for (let j = Math.max(0, edge[i]); j < M; j++) cells[i * M + j] = 1;

  const pickAlong = ([from, to]) => Math.min(N - 1, Math.max(0, Math.floor((from + rand() * (to - from)) * N)));

  // 2. detached pixels: outside the edge, touching nothing (not even at a corner)
  const clear = (i, j, except) => around.every(([di, dj]) => {
    const a = i + di, b = j + dj;
    return (except && a === except[0] && b === except[1]) || !get(a, b);
  });
  const d = s.detached;
  for (let placed = 0, tries = 0; placed < d.count && tries < d.count * 25; tries++) {
    const i = pickAlong(d.along), j = edge[i] - between(rand, d.distance);
    if (!inGrid(i, j) || get(i, j) || !clear(i, j)) continue;
    put(i, j, 1);
    placed++;
    if (rand() < d.pairs) {                               // a neighbour, still apart from the rest
      const [di, dj] = [[1, 0], [-1, 0], [0, -1]][Math.floor(rand() * 3)];
      const a = i + di, b = j + dj;
      if (inGrid(a, b) && !get(a, b) && clear(a, b, [i, j])) put(a, b, 1);
    }
  }

  // 3. cutouts: holes inside the photo, with photo all round them
  const c = s.cutouts;
  for (let made = 0, tries = 0; made < c.count && tries < c.count * 25; tries++) {
    const i = pickAlong(c.along), j = Math.max(0, edge[i]) + between(rand, c.inset);
    if (!get(i, j) || !around.every(([di, dj]) => get(i + di, j + dj))) continue;
    put(i, j, 0);
    made++;
  }

  // 4. marks: small drawn shapes, set against the edge ('#' photo, '.' background,
  //    anything else left as it is). drawn as they look on screen: rows go down,
  //    columns go right, whichever way the edge runs
  for (const { at = 0, offset = 0, shape = ['#'] } of s.marks || []) {
    const i0 = Math.min(N - 1, Math.max(0, Math.round(at * N)));
    const j0 = edge[i0] + offset;
    shape.forEach((line, row) => [...line].forEach((ch, col) => {
      if (ch !== '#' && ch !== '.') return;
      const [di, dj] = vertical ? [row, col] : [col, row];
      put(i0 + di, j0 + dj, ch === '#' ? 1 : 0);
    }));
  }

  // 5. hand-placed cells, relative to the edge
  const place = (list, v) => (list || []).forEach(([along, offset]) => {
    const i = along < 0 ? N + along : along;
    if (i >= 0 && i < N) put(i, edge[i] + offset, v);
  });
  place(s.add, 1);
  place(s.remove, 0);

  return { cells, edge };
}

/* '52% 40%' → [0.52, 0.4] */
const parseFocus = f => {
  const [x = '50%', y = '50%'] = String(f || '').trim().split(/\s+/);
  const n = v => (Number.isFinite(parseFloat(v)) ? parseFloat(v) / 100 : 0.5);
  return [n(x), n(y)];
};

function setUp(host) {
  const img = host.querySelector('.pixel-reveal__photo');
  const canvas = host.querySelector('.pixel-reveal__canvas');
  if (!img) return;

  const pattern = PATTERNS[host.dataset.pattern] || {};
  const photo = PHOTOS?.photos?.find(p => p.id === host.dataset.photo) || null;
  const container = host.parentElement;
  const protect = host.dataset.pixelProtect || '';

  // the photo's files come from its settings (the <img> in the page should match, so it loads early)
  if (photo && PHOTOS.folder && !img.getAttribute('src')?.endsWith(photo.small.src)) {
    img.srcset = `${PHOTOS.folder}${photo.small.src} ${photo.small.width}w, ${PHOTOS.folder}${photo.large.src} ${photo.large.width}w`;
    img.src = PHOTOS.folder + photo.small.src;
  }
  // a photo's focal point for a layout (upright tablets can have their own: tabletPortrait).
  // set on the element for the fallback <img> too, and kept up to date as the layout changes
  const focusFor = layout => {
    const f = photo?.focus || {};
    return (layout === 'tablet' && PORTRAIT.matches && f.tabletPortrait) || f[layout] || f.desktop || '50% 50%';
  };
  const setFocus = () => host.style.setProperty('--pixel-focus', focusFor(layoutNow()));
  setFocus();
  [...LAYOUTS.map(([, mq]) => mq).filter(Boolean), PORTRAIT].forEach(mq => mq.addEventListener('change', setFocus));

  const ctx = canvas?.getContext?.('2d');
  const fail = () => host.classList.remove('is-pending', 'is-rendered');   // the plain photo shows
  if (!ctx) return fail();

  function draw() {
    const layout = layoutNow();
    const s = settingsFor(pattern, layout);
    const focus = focusFor(layout);

    const box = canvas.getBoundingClientRect();
    const frame = host.getBoundingClientRect();
    const ref = s.relativeTo === 'frame' ? frame : container.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || !img.naturalWidth) return;

    // the grid: square cells sized from the area being drawn on (the frame plus its
    // bleed), then fitted exactly along the edge, staying within cell.min – cell.max
    const vertical = s.edge !== 'horizontal';
    const alongLen = vertical ? box.height : box.width;
    const acrossLen = vertical ? box.width : box.height;
    const target = Math.min(s.cell.max, Math.max(s.cell.min, Math.sqrt(box.width * box.height) * s.cell.size / 100));
    let N = Math.max(1, Math.round(alongLen / target));
    if (alongLen / N > s.cell.max) N = Math.ceil(alongLen / s.cell.max);
    else if (alongLen / N < s.cell.min && N > 1) N = Math.max(1, Math.floor(alongLen / s.cell.min));
    const cell = alongLen / N;
    const M = Math.ceil(acrossLen / cell - 1e-6);
    const refStart = vertical ? ref.left - box.left : ref.top - box.top;
    const refLen = vertical ? ref.width : ref.height;
    // the lean, end to end, in px; no shallower than maxAngle (degrees off straight)
    let lean = s.diagonal * refLen;
    if (Number.isFinite(s.maxAngle)) lean = Math.sign(lean) * Math.min(Math.abs(lean), Math.tan(s.maxAngle * Math.PI / 180) * alongLen);
    const lineAt = t => (refStart + s.position * refLen + lean * (0.5 - t)) / cell;

    const { cells, edge } = buildPattern(s, N, M, lineAt, vertical);
    const rows = vertical ? N : M, cols = vertical ? M : N;
    const at = (r, c) => (vertical ? cells[r * M + c] : cells[c * M + r]);

    // the photo, cropped to the frame (cover) at its focal point; it can carry on past the frame
    const [fx, fy] = parseFocus(focus);
    const scale = Math.max(frame.width / img.naturalWidth, frame.height / img.naturalHeight);
    const iw = img.naturalWidth * scale, ih = img.naturalHeight * scale;
    const ix = frame.left - box.left + (frame.width - iw) * fx;
    const iy = frame.top - box.top + (frame.height - ih) * fy;

    // the areas to keep clear: the protected elements, plus `protect` cells round them
    const pad = s.protect * cell;
    const keepClear = protect ? [...document.querySelectorAll(protect)].map(el => {
      const r = el.getBoundingClientRect();
      return { l: r.left - box.left - pad, t: r.top - box.top - pad, r: r.right - box.left + pad, b: r.bottom - box.top + pad };
    }) : [];

    // the cells to draw, on whole device pixels
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const shown = new Uint8Array(rows * cols);
    const path = new Path2D();
    const eps = 0.5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!at(r, c)) continue;
        const x0 = c * cell, y0 = r * cell, x1 = x0 + cell, y1 = y0 + cell;
        if (x0 < ix - eps || y0 < iy - eps || Math.min(x1, box.width) > ix + iw + eps || Math.min(y1, box.height) > iy + ih + eps) continue;   // the photo doesn't reach
        if (keepClear.some(k => x0 < k.r && x1 > k.l && y0 < k.b && y1 > k.t)) continue;   // too near the text
        shown[r * cols + c] = 1;
        const px0 = Math.round(x0 * dpr), py0 = Math.round(y0 * dpr);
        path.rect(px0, py0, Math.round(x1 * dpr) - px0, Math.round(y1 * dpr) - py0);
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.clip(path);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // the photo's own edges rounded out to whole device pixels (a stretch of under one), so
    // where it meets the hero's edge there's no half-covered line of pixels
    const dx0 = Math.floor(ix * dpr), dy0 = Math.floor(iy * dpr);
    ctx.drawImage(img, dx0, dy0, Math.ceil((ix + iw) * dpr) - dx0, Math.ceil((iy + ih) * dpr) - dy0);
    ctx.restore();

    // kept for later (e.g. switching cells one by one)
    host.pixelReveal = { layout, settings: s, rows, cols, cell, edge, cells: shown, redraw: schedule };
    host.classList.remove('is-pending');
    host.classList.add('is-rendered');
  }

  let frameId = 0;
  function schedule() {
    if (frameId) return;
    frameId = requestAnimationFrame(() => {
      frameId = 0;
      try { draw(); } catch (err) { fail(); console.error(err); }
    });
  }

  const ready = () => { schedule(); new ResizeObserver(schedule).observe(host); new ResizeObserver(schedule).observe(container); };
  const loaded = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(ready);
  if (img.complete && img.naturalWidth) loaded();
  else if (img.complete && img.getAttribute('src')) fail();   // already failed to load
  else {
    img.addEventListener('load', loaded, { once: true });
    img.addEventListener('error', fail, { once: true });
  }
  document.fonts?.ready.then(schedule);
}

hosts.forEach(setUp);
})();
