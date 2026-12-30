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

   it starts with the element's own photo and pattern (data-photo, data-pattern),
   standing still. a slideshow (js/components/pixel-slideshow.js) can change them
   through el.pixelReveal:
     ready                  a promise: the first composition is on screen
     load(photoId)          a promise of that photo's image, loaded (one file: the
                            size the browser picks for the screen, as for the <img>)
     show(photoId, pattern, image, { transition })
                            switch to that photo + pattern: at once, or through a
                            pixel transition (square cells of the new composition
                            replace the old in growing clusters: photo and pixel
                            edge change together). a promise: resolves once it's
                            fully shown
     finish()               end a transition now (shows the new composition)
   and what's on screen: photo, pattern, layout, rows, cols, cell, cells.
   if the canvas can't be used, or the first photo fails, the plain <img> stays.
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

/* ---- the order a transition's cells change in ----
   n cells (those that change: photo in the outgoing or incoming pattern), at
   their grid positions (rows[i], cols[i]). clusters: `cluster` cells each, on
   average. each grows from a seed cell, starting at a staggered time, outwards
   (a little jitter keeps its edge organic), until they meet; so it begins as
   scattered single cells that spread into larger connected areas. a direction
   tilts it to start from one side. returns the cells' indexes in the order they
   change: the caller spaces them evenly, so the pace is steady */
function revealOrder(rows, cols, o, rand) {
  const n = rows.length;
  if (!n) return [];
  const k = Math.max(1, Math.min(n, Math.round(n / Math.max(1, o.cluster))));
  const seeds = [];
  for (let s = 0; s < k; s++) seeds.push(Math.floor(rand() * n));
  const spacing = Math.sqrt(n / k);                       // about how far apart the seeds are, in cells
  const starts = seeds.map(() => rand() * o.stagger * spacing * 1.5);
  const jitter = 0.4 + 0.8 * o.stagger;                   // cells of wobble on each cluster's edge

  let r0 = Infinity, r1 = -Infinity, c0 = Infinity, c1 = -Infinity;
  for (let i = 0; i < n; i++) { r0 = Math.min(r0, rows[i]); r1 = Math.max(r1, rows[i]); c0 = Math.min(c0, cols[i]); c1 = Math.max(c1, cols[i]); }
  const side = {
    left:   i => (cols[i] - c0) / Math.max(1, c1 - c0),
    right:  i => (c1 - cols[i]) / Math.max(1, c1 - c0),
    top:    i => (rows[i] - r0) / Math.max(1, r1 - r0),
    bottom: i => (r1 - rows[i]) / Math.max(1, r1 - r0),
  }[o.direction];
  const lean = side ? Math.min(1, Math.max(0, o.directionStrength)) : 0;

  const grow = new Float32Array(n);
  let most = 0;
  for (let i = 0; i < n; i++) {
    let t = Infinity;
    for (let s = 0; s < k; s++) {
      const j = seeds[s];
      t = Math.min(t, starts[s] + Math.hypot(rows[i] - rows[j], cols[i] - cols[j]));
    }
    grow[i] = t + (rand() - 0.5) * jitter;
    most = Math.max(most, grow[i]);
  }
  const when = new Float32Array(n);
  for (let i = 0; i < n; i++) when[i] = (1 - lean) * (grow[i] / (most || 1)) + lean * (side ? side(i) : 0);
  return [...when.keys()].sort((a, b) => when[a] - when[b]);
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

  const container = host.parentElement;
  const protect = host.dataset.pixelProtect || '';
  const photoById = id => PHOTOS?.photos?.find(p => p.id === id) || null;
  const filesFor = photo => ({
    srcset: `${PHOTOS.folder}${photo.small.src} ${photo.small.width}w, ${PHOTOS.folder}${photo.large.src} ${photo.large.width}w`,
    src: PHOTOS.folder + photo.small.src,
  });

  // the composition on screen: a photo (its settings + a loaded image) and a pattern.
  // it starts as the element's own (data-photo, data-pattern, the <img>)
  const first = photoById(host.dataset.photo);
  let current = { photo: first, patternName: host.dataset.pattern, image: img };

  // the photo's files come from its settings (the <img> in the page should match, so it loads early)
  if (first && PHOTOS.folder && !img.getAttribute('src')?.endsWith(first.small.src)) {
    const files = filesFor(first);
    img.srcset = files.srcset;
    img.src = files.src;
  }
  // a photo's focal point for a layout (upright tablets can have their own: tabletPortrait).
  // set on the element for the fallback <img> (always the first photo), kept up to date
  const focusFor = (photo, layout) => {
    const f = photo?.focus || {};
    return (layout === 'tablet' && PORTRAIT.matches && f.tabletPortrait) || f[layout] || f.desktop || '50% 50%';
  };
  const setFocus = () => host.style.setProperty('--pixel-focus', focusFor(first, layoutNow()));
  setFocus();
  [...LAYOUTS.map(([, mq]) => mq).filter(Boolean), PORTRAIT].forEach(mq => mq.addEventListener('change', setFocus));

  const ctx = canvas?.getContext?.('2d');
  const fail = () => host.classList.remove('is-pending', 'is-rendered');   // the plain photo shows
  if (!ctx) return fail();

  /* draws a composition onto a canvas (the one on screen, or an off-screen one), at the
     on-screen canvas's size. returns what was drawn, or null if there's nothing to draw yet */
  function render(target, { photo, patternName, image }) {
    const layout = layoutNow();
    const s = settingsFor(PATTERNS[patternName] || {}, layout);
    const focus = focusFor(photo, layout);

    const box = canvas.getBoundingClientRect();
    const frame = host.getBoundingClientRect();
    const ref = s.relativeTo === 'frame' ? frame : container.getBoundingClientRect();
    if (box.width < 1 || box.height < 1 || !image?.naturalWidth) return null;

    // the grid: square cells sized from the area being drawn on (the frame plus its
    // bleed), then fitted exactly along the edge, staying within cell.min – cell.max
    const vertical = s.edge !== 'horizontal';
    const alongLen = vertical ? box.height : box.width;
    const acrossLen = vertical ? box.width : box.height;
    const targetSize = Math.min(s.cell.max, Math.max(s.cell.min, Math.sqrt(box.width * box.height) * s.cell.size / 100));
    let N = Math.max(1, Math.round(alongLen / targetSize));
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
    const scale = Math.max(frame.width / image.naturalWidth, frame.height / image.naturalHeight);
    const iw = image.naturalWidth * scale, ih = image.naturalHeight * scale;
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
    if (target.width !== W) target.width = W;
    if (target.height !== H) target.height = H;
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

    const g = target.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, W, H);
    g.save();
    g.clip(path);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    // the photo's own edges rounded out to whole device pixels (a stretch of under one), so
    // where it meets the hero's edge there's no half-covered line of pixels
    const dx0 = Math.floor(ix * dpr), dy0 = Math.floor(iy * dpr);
    g.drawImage(image, dx0, dy0, Math.ceil((ix + iw) * dpr) - dx0, Math.ceil((iy + ih) * dpr) - dy0);
    g.restore();

    return { layout, settings: s, rows, cols, cell, edge, cells: shown };
  }

  // what's on screen, kept as data (and the controls a slideshow uses: see the end)
  const api = host.pixelReveal = { redraw: schedule };
  const keep = (info, comp) => Object.assign(api, info, { photo: comp.photo?.id || null, pattern: comp.patternName });

  // ---- a pixel transition from one composition to the next ----
  // the incoming one is drawn off screen once; then, frame by frame, square cells of
  // it are copied over the outgoing one on the canvas (photo where it has photo, the
  // background where it hasn't), in a staggered, clustered order. each cell is copied
  // exactly, on whole device pixels: crisp, aligned, no seams. it ends identical to
  // the incoming composition drawn on its own
  let fade = null;   // { raf, done }
  const incoming = document.createElement('canvas');
  function endFade() {
    if (!fade) return;
    cancelAnimationFrame(fade.raf);
    const { done } = fade;
    fade = null;
    done();
  }

  function draw() {
    if (fade) return endFade();                   // e.g. a resize mid-transition: the new one, at once (endFade draws it)
    const info = render(canvas, current);
    if (!info) return;
    keep(info, current);
    host.classList.remove('is-pending');
    host.classList.add('is-rendered');
    markReady();
  }

  let frameId = 0;
  function schedule() {
    if (frameId) return;
    frameId = requestAnimationFrame(() => {
      frameId = 0;
      try { draw(); } catch (err) { fail(); console.error(err); }
    });
  }

  // is any of this rectangle (css px, on the canvas) photo in a drawn composition?
  const photoIn = (info, x0, y0, x1, y1) => {
    if (!info?.cells) return true;
    const { rows, cols, cell, cells } = info;
    const ra = Math.max(0, Math.floor(y0 / cell + 1e-6)), rb = Math.min(rows - 1, Math.ceil(y1 / cell - 1e-6) - 1);
    const ca = Math.max(0, Math.floor(x0 / cell + 1e-6)), cb = Math.min(cols - 1, Math.ceil(x1 / cell - 1e-6) - 1);
    for (let r = ra; r <= rb; r++) for (let c = ca; c <= cb; c++) if (cells[r * cols + c]) return true;
    return false;
  };

  /* show another photo + pattern. image: that photo, loaded (see load below).
     transition: nothing = at once; or { durationMs, cell, cluster, stagger,
     direction, directionStrength, seed } (js/content/hero-slideshow.js explains
     them). resolves once it's fully on screen */
  function show(photoId, patternName, image, { transition } = {}) {
    endFade();
    const next = { photo: photoById(photoId), patternName, image };
    const was = { rows: api.rows, cols: api.cols, cell: api.cell, cells: api.cells };
    return new Promise(resolve => {
      const now = () => { current = next; draw(); resolve(); };
      const o = transition || {};
      if (!(o.durationMs > 0) || !host.classList.contains('is-rendered') || document.hidden) return now();
      const info = render(incoming, next);
      if (!info || incoming.width !== canvas.width || incoming.height !== canvas.height) return now();
      current = next;
      keep(info, next);

      // the transition's grid: the incoming pattern's squares, or a whole fraction /
      // multiple of them (cell: 0.5 = each split in four, 2 = two by two), so its
      // squares line up with the patterns' exactly
      const f = Number(o.cell) > 0 ? Number(o.cell) : 1;
      const size = f >= 1 ? info.cell * Math.round(f) : info.cell / Math.round(1 / f);
      const box = canvas.getBoundingClientRect();
      const R = Math.ceil(box.height / size - 1e-6), C = Math.ceil(box.width / size - 1e-6);
      const dpr = canvas.width / box.width;
      const rows = [], cols = [], rects = [];
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const x0 = c * size, y0 = r * size, x1 = Math.min(box.width, x0 + size), y1 = Math.min(box.height, y0 + size);
        if (!photoIn(was, x0, y0, x1, y1) && !photoIn(info, x0, y0, x1, y1)) continue;   // background before and after: nothing changes
        const px0 = Math.round(x0 * dpr), py0 = Math.round(y0 * dpr);
        rows.push(r); cols.push(c);
        rects.push([px0, py0, Math.min(canvas.width, Math.round(x1 * dpr)) - px0, Math.min(canvas.height, Math.round(y1 * dpr)) - py0]);
      }
      const order = revealOrder(rows, cols, {
        cluster: o.cluster ?? 24, stagger: Math.min(1, Math.max(0, o.stagger ?? 0.6)),
        direction: o.direction, directionStrength: o.directionStrength ?? 0.35,
      }, seeded(o.seed ?? 1));

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.imageSmoothingEnabled = false;
      const copy = ([x, y, w, h]) => {
        if (w <= 0 || h <= 0) return;
        ctx.clearRect(x, y, w, h);
        ctx.drawImage(incoming, x, y, w, h, x, y, w, h);
      };
      let done = 0;
      const t0 = performance.now();
      const step = time => {
        const t = Math.min(1, (time - t0) / o.durationMs);
        const upTo = Math.floor(t * order.length);
        for (; done < upTo; done++) copy(rects[order[done]]);   // the same number of cells every frame: a steady pace
        if (t < 1) { fade.raf = requestAnimationFrame(step); return; }
        fade = null;
        ctx.clearRect(0, 0, canvas.width, canvas.height);      // finally the whole incoming composition, exactly
        ctx.drawImage(incoming, 0, 0);
        ctx.imageSmoothingEnabled = true;
        resolve();
      };
      fade = { raf: requestAnimationFrame(step), done: () => { draw(); resolve(); } };
    });
  }

  /* a photo's image, by id, loaded and decoded: one file, the size the browser picks
     for this screen from the same srcset / sizes as the <img>. kept once loaded.
     rejects if it can't be loaded */
  const images = new Map();
  function load(photoId) {
    if (photoId === first?.id) return imgReady;
    if (!images.has(photoId)) {
      const photo = photoById(photoId);
      const loading = photo && PHOTOS.folder ? new Promise((resolve, reject) => {
        const im = new Image();
        im.decoding = 'async';
        im.alt = '';
        im.sizes = img.sizes;
        const files = filesFor(photo);
        im.srcset = files.srcset;
        im.src = files.src;
        im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => resolve(im));
        im.onerror = () => reject(new Error(`photo ${photoId} didn't load`));
      }) : Promise.reject(new Error(`no photo ${photoId}`));
      images.set(photoId, loading);
    }
    return images.get(photoId);
  }

  let markReady;
  const ready = new Promise(resolve => { markReady = resolve; });
  let imgOk, imgBad;
  const imgReady = new Promise((resolve, reject) => { imgOk = resolve; imgBad = reject; });
  imgReady.catch(() => {});
  Object.assign(api, { ready, show, load, finish: () => { if (fade) endFade(); } });

  const start = () => { imgOk(img); schedule(); new ResizeObserver(schedule).observe(host); new ResizeObserver(schedule).observe(container); };
  const loaded = () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(start);
  const broken = () => { imgBad(new Error('the first photo didn\'t load')); fail(); };
  if (img.complete && img.naturalWidth) loaded();
  else if (img.complete && img.getAttribute('src')) broken();   // already failed to load
  else {
    img.addEventListener('load', loaded, { once: true });
    img.addEventListener('error', broken, { once: true });
  }
  document.fonts?.ready.then(schedule);
}

hosts.forEach(setUp);
})();
