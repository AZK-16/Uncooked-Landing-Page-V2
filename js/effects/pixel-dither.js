/* ============================================================
   pixel-dither edge — the photo breaks up into dithered pixels where it
   meets the card's text. engine ported from dither-playground.html.

   applied to every feature card image (js/components/feature-card.js) via
   FeatureCards.addMediaEffect. a card opts out with  dither: false  in its content.

   which edge dissolves comes from CSS: --fc-dither-edge on the card list
   (top when the text sits above the image, left when it sits beside it),
   see css/components/feature-card.css.

   the <img> stays in the page (for its alt text) but is drawn by a canvas.
   ============================================================ */

(() => {
'use strict';

/* ---------- settings: "uncooked pixel-dither edge" (from the playground) ---------- */
/* shape 'rounded' = squares with slightly rounded corners (ROUNDED_CORNER below); it behaves like
   'circle' everywhere (was 'circle'), each square holding the same area a circle would */
const CARD_SETTINGS = Object.freeze({
  shape: 'rounded', pixelSize: 3.1, spacing: 2.25, sizeVar: 28,   /* pixel size + gap, in px (was 2.8 / 2.05; before that 3.75 / 2.75) */
  method: 'bayer', distribution: 'mixed', density: 50, clustering: 14, randomness: 27,
  detached: 6, scale: 200, seed: 2207,
  placement: 'inside', depth: 81, softness: 61, irregularity: 4, opacity: 100,
  fill: 'photo', dither: true,
});

/* corner radius of a 'rounded' pixel, as a share of its width (.12 = 12%) */
const ROUNDED_CORNER = 0.12;

/* ---------- hover motion ----------
   while a card is hovered, a slow, low-amplitude wave travels along the dither
   boundary. nothing else moves: every circle stays on its grid cell, the seed,
   spacing and thresholds never change — the wave only shifts where the boundary
   sits, so each circle's radius swells and shrinks smoothly as it passes.
   the wave is scaled by k, which eases 0 → 1 on hover and back to 0 on leave,
   so k = 0 is exactly the still pattern.
   speed / intensity / fade multipliers are in CSS (--fc-dither-hover-*, feature-card.css). */
const MOTION = Object.freeze({
  amplitude: 6,      // px the boundary rises and falls (at intensity 1)
  period: 3.5,       // seconds per wave cycle (at speed 1)
  wavelength: 260,   // px between wave crests along the edge
});

/* ---------- seeded noise (same seed, same pixels) ---------- */
const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function fmix(h) {
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
}
function hash(x, y, s) {
  const h = fmix((fmix(Math.imul(s | 0, 0x9e3779b1) ^ (x | 0)) + Math.imul(y | 0, 0x27d4eb2d)) | 0);
  return (h >>> 0) / 4294967296;
}
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm1(x, s) {
  let sum = 0, amp = 1, f = 1, norm = 0;
  for (let o = 0; o < 3; o++) {
    sum += (vnoise(x * f + o * 31.7, o * 7.3, s + o) - 0.5) * 2 * amp;
    norm += amp; amp *= 0.5; f *= 2.13;
  }
  return clamp(sum / norm * 1.6, -1, 1);
}
function fbm2(x, y, s) {
  return (vnoise(x, y, s) - 0.5) * 1.6 + (vnoise(x * 2.07 + 17.1, y * 2.07 + 3.7, s + 1) - 0.5) * 0.8;
}
function mulberry32(a) {
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const BAYER = (() => {
  let m = [[0]];
  for (let n = 1; n < 8; n *= 2) {
    const r = Array.from({ length: n * 2 }, () => new Array(n * 2));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const v = m[y][x] * 4;
      r[y][x] = v; r[y][x + n] = v + 2; r[y + n][x] = v + 3; r[y + n][x + n] = v + 1;
    }
    m = r;
  }
  return Float32Array.from(m.flat(), v => (v + 0.5) / 64);
})();

const blueCache = new Map();
function blueNoise(seed) {
  if (blueCache.has(seed)) return blueCache.get(seed);
  const N = 64, S = N * N, SIG = 1.5, KR = 5;
  const rnd = mulberry32(seed ^ 0x5bd1e995);
  const kx = [], ky = [], kw = [];
  for (let dy = -KR; dy <= KR; dy++) for (let dx = -KR; dx <= KR; dx++) { kx.push(dx); ky.push(dy); kw.push(Math.exp(-(dx * dx + dy * dy) / (2 * SIG * SIG))); }
  const E = new Float32Array(S), B = new Uint8Array(S), rank = new Int32Array(S);
  const splat = (p, sgn) => {
    const x = p & (N - 1), y = p >> 6;
    for (let k = 0; k < kw.length; k++) E[((y + ky[k]) & (N - 1)) * N + ((x + kx[k]) & (N - 1))] += sgn * kw[k];
  };
  const tightest = () => { let m = -Infinity, mi = -1; for (let p = 0; p < S; p++) if (B[p] && E[p] > m) { m = E[p]; mi = p; } return mi; };
  const largestVoid = () => { let m = Infinity, mi = -1; for (let p = 0; p < S; p++) if (!B[p] && E[p] < m) { m = E[p]; mi = p; } return mi; };
  const ones = Math.round(S * 0.1);
  for (let n = 0; n < ones;) { const p = (rnd() * S) | 0; if (!B[p]) { B[p] = 1; splat(p, 1); n++; } }
  for (let it = 0; it < S; it++) {
    const c = tightest(); B[c] = 0; splat(c, -1);
    const v = largestVoid(); B[v] = 1; splat(v, 1);
    if (v === c) break;
  }
  const B0 = B.slice(), E0 = E.slice();
  for (let r = ones - 1; r >= 0; r--) { const c = tightest(); B[c] = 0; splat(c, -1); rank[c] = r; }
  B.set(B0); E.set(E0);
  for (let r = ones; r < S; r++) { const v = largestVoid(); B[v] = 1; splat(v, 1); rank[v] = r; }
  const out = Float32Array.from(rank, r => (r + 0.5) / S);
  blueCache.set(seed, out);
  return out;
}

function vnoiseP(x, y, s, P) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % P) + P) % P, y0 = ((yi % P) + P) % P, x1 = (x0 + 1) % P, y1 = (y0 + 1) % P;
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/* per-cell threshold tile (256×256, seamless), cached per settings */
const thrCache = new Map();
function getThreshold(st) {
  const key = [st.method, st.seed, st.clustering, st.randomness, st.scale].join('|');
  if (thrCache.has(key)) return thrCache.get(key);
  const N = 256, seed = st.seed | 0, sc = st.scale / 100;
  const ox = (hash(7, 11, seed) * 64) | 0, oy = (hash(13, 17, seed) * 64) | 0;
  const lattice = cells => Math.max(1, Math.round(N / cells));
  let base;
  if (st.method === 'bayer') base = (i, j) => BAYER[((j + oy) & 7) * 8 + ((i + ox) & 7)];
  else if (st.method === 'white') base = (i, j) => hash(i, j, seed + 11);
  else if (st.method === 'blue') { const T = blueNoise(seed); base = (i, j) => T[((j + oy) & 63) * 64 + ((i + ox) & 63)]; }
  else { const P = lattice(2.2 * sc), f = P / N; base = (i, j) => 0.6 * vnoiseP(i * f, j * f, seed + 23, P) + 0.4 * hash(i, j, seed + 29); }

  const wc = st.clustering / 100 * 0.8, wr = st.randomness / 100 * 0.6;
  const PC = lattice(6 * sc), cf = PC / N;
  const raw = new Float32Array(N * N);
  for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
    let v = base(i, j);
    if (wc) v += (vnoiseP(i * cf, j * cf, seed + 37, PC) - v) * wc;
    if (wr) v += (hash(i, j, seed + 41) - v) * wr;
    raw[k] = v;
  }
  let tile = raw;
  if (wc || wr || st.method === 'clustered') {
    const order = new Uint32Array(N * N).map((_, k) => k).sort((a, b) => raw[a] - raw[b]);
    tile = new Float32Array(N * N);
    for (let r = 0; r < order.length; r++) tile[order[r]] = (r + 0.5) / order.length;
  }
  const fn = (i, j) => tile[((j & 255) << 8) | (i & 255)];
  thrCache.set(key, fn);
  return fn;
}

/* ---------- renderer ---------- */
const dprNow = () => clamp(window.devicePixelRatio || 1, 1, 4);

// space between the text and the image, along the dissolving edge (strays may float into it)
function gapToText(T, orient, box) {
  const copy = T.media.closest('.feature-card')?.querySelector('.feature-card__copy');
  if (!copy) return 0;
  const last = copy.lastElementChild || copy;
  const r = (orient === 'top' || orient === 'bottom') ? last.getBoundingClientRect() : copy.getBoundingClientRect();
  const g = orient === 'top' ? box.top - r.bottom : orient === 'bottom' ? r.top - box.bottom
          : orient === 'left' ? box.left - r.right : r.left - box.right;
  return Math.max(0, Math.floor(g - 8));
}

function render(T, force) {
  if (!T.ready) return;
  const st = T.st, host = T.media;
  const box = host.getBoundingClientRect();
  if (box.width < 2 || box.height < 2) return;
  const cs = getComputedStyle(host);
  const orient = (cs.getPropertyValue('--fc-dither-edge').trim() || 'top');
  const depthCss = parseFloat(cs.getPropertyValue('--fc-dither-depth'));   // optional per-layout override, px
  const irrCss = parseFloat(cs.getPropertyValue('--fc-dither-irregularity'));   // optional per-layout override, 0–100
  const irregularity = isFinite(irrCss) ? irrCss : st.irregularity;
  // framing of the photo for the current layout (set per card, resolved in feature-card.css)
  const ics = getComputedStyle(T.img);
  T.focus = parseFocus(ics.getPropertyValue('--fc-img-pos-now'));
  T.zoom = Math.max(1, parseFloat(ics.getPropertyValue('--fc-img-zoom-now')) || 1);
  const vertical = orient === 'top' || orient === 'bottom';
  const dpr = dprNow();
  const extAvail = gapToText(T, orient, box);
  // where the box sits within a device pixel: the canvas is shifted by this so its pixels land
  // exactly on the screen's — never resampled, so the dots stay crisp
  const frac = v => v - Math.floor(v);
  const fx = frac((box.left + scrollX) * dpr), fy = frac((box.top + scrollY) * dpr);
  const key = [box.width, box.height, dpr, extAvail, orient, depthCss, irregularity, T.version, fx.toFixed(2), fy.toFixed(2), T.focus.join(','), T.zoom].join('|');
  if (!force && key === T.lastKey) return;
  T.lastKey = key;
  const mk = T.motion.k, time = T.motion.time;   // hover motion: 0 = still

  const L = vertical ? box.width : box.height;
  const D = vertical ? box.height : box.width;
  const depth = depthCss > 0 ? depthCss : st.depth, sc = st.scale / 100, seed = st.seed | 0;
  const det = st.detached / 100, sv = st.sizeVar / 100, op = st.opacity / 100, rn = st.randomness / 100;
  const A = (irregularity / 100) * (0.9 * depth + 10);
  const R = 0.5 * depth + 10;
  const WARP = 0.28;
  const dist = st.distribution, orgMax = dist === 'structured' ? 0 : 1;
  const c = st.placement === 'inside' ? A + depth / 2 : st.placement === 'outside' ? -(A + depth / 2) : 0;
  const drift = mk * MOTION.amplitude;                       // wave height, px
  const dOuter = c - A - depth / 2 - WARP * depth * orgMax - (det > 0 ? R : 0) - drift;
  const dInner = c + A + depth / 2 + WARP * depth * orgMax + (det > 0 ? R * 0.5 : 0) + drift;
  const ext = st.dither ? clamp(-dOuter, 0, extAvail) : 0;

  const extD = Math.round(ext * dpr), LD = Math.ceil(L * dpr) + 1, DD = Math.ceil(D * dpr) + 1;   // +1: still covers the box after the shift (the card clips the spare)
  const CW = vertical ? LD : extD + DD, CH = vertical ? extD + DD : LD;
  const cv = T.canvas;
  if (cv.width !== CW || cv.height !== CH) { cv.width = CW; cv.height = CH; }
  cv.style.width = CW / dpr + 'px'; cv.style.height = CH / dpr + 'px';
  cv.style.left = ((orient === 'left' ? -extD : 0) - fx) / dpr + 'px';
  cv.style.top = ((orient === 'top' ? -extD : 0) - fy) / dpr + 'px';
  const ctx = cv.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.clearRect(0, 0, CW, CH);

  if (!T.buf || T.buf.length !== CW * CH) T.buf = new Uint8Array(CW * CH); else T.buf.fill(0);
  const buf = T.buf;
  const toXY = (u0, u1, e0, e1) => orient === 'top' ? [u0, e0, u1, e1] : orient === 'bottom' ? [u0, CH - e1, u1, CH - e0]
    : orient === 'left' ? [e0, u0, e1, u1] : [CW - e1, u0, CW - e0, u1];
  const rect = (u0, u1, e0, e1, a) => {
    let [x0, y0, x1, y1] = toXY(u0, u1, e0, e1);
    if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > CW) x1 = CW; if (y1 > CH) y1 = CH;
    if (x0 >= x1 || y0 >= y1) return;
    if (a >= 255) { for (let y = y0; y < y1; y++) buf.fill(255, y * CW + x0, y * CW + x1); return; }
    for (let y = y0; y < y1; y++) for (let k = y * CW + x0, end = y * CW + x1; k < end; k++) if (buf[k] < a) buf[k] = a;
  };
  const mapPt = (u, e) => orient === 'top' ? [u, e] : orient === 'bottom' ? [u, CH - e] : orient === 'left' ? [e, u] : [CW - e, u];

  const shape = st.shape;
  const NB = 12;
  const buckets = Array.from({ length: NB }, () => new Path2D()), holePath = new Path2D();
  const holeRects = [];
  let nPath = 0, nHolePath = 0;
  // round = always draw circles / rounded squares / diamonds as shapes, even tiny ones (hover motion)
  const addDot = (cu, ce, s, rr, a, hole, round) => {
    if (s < 0.35) return;
    const A255 = Math.round(a * 255);
    const put = (u0, u1, e0, e1) => hole ? holeRects.push([u0, u1, e0, e1]) : rect(u0, u1, e0, e1, A255);
    if (shape === 'square' || (!round && (shape === 'circle' || shape === 'rounded' || shape === 'diamond') && s < 1.6)) {
      const si = Math.max(1, Math.floor(s + rr)), x = Math.round(cu - si / 2), y = Math.round(ce - si / 2);
      put(x, x + si, y, y + si);
    } else if (shape === 'cross') {
      let si = Math.max(3, Math.floor(s + rr)); const arm = Math.max(1, Math.round(si / 3));
      if ((si - arm) & 1) si++;
      const x = Math.round(cu - si / 2), y = Math.round(ce - si / 2), off = (si - arm) / 2;
      put(x + off, x + off + arm, y, y + si);
      put(x, x + si, y + off, y + off + arm);
    } else {
      const p = hole ? holePath : buckets[clamp(Math.round(a * (NB - 1)), 0, NB - 1)];
      const [X, Y] = mapPt(cu, ce);
      if (shape === 'circle') { const r = s / 2; p.moveTo(X + r, Y); p.arc(X, Y, r, 0, TAU); }
      else if (shape === 'rounded') {
        // clockwise, like the circles, so overlapping pixels merge (nonzero fill)
        const h = s / 2, r = s * ROUNDED_CORNER, x0 = X - h, y0 = Y - h, x1 = X + h, y1 = Y + h;
        p.moveTo(x0 + r, y0);
        p.arcTo(x1, y0, x1, y1, r); p.arcTo(x1, y1, x0, y1, r);
        p.arcTo(x0, y1, x0, y0, r); p.arcTo(x0, y0, x1, y0, r);
        p.closePath();
      }
      else { const hh = s / 2; p.moveTo(X, Y - hh); p.lineTo(X + hh, Y); p.lineTo(X, Y + hh); p.lineTo(X - hh, Y); p.closePath(); }
      if (hole) nHolePath++; else nPath++;
    }
  };

  let eBand = extD;
  if (st.dither) {
    const P = st.pixelSize + st.spacing;
    const pd = Math.max(1, P * dpr), Pe = pd / dpr;
    const sizeD = st.pixelSize * dpr, spD = st.spacing * dpr;
    const nI = Math.ceil(LD / pd);
    const jStart = Math.floor(Math.max(dOuter, -ext) / Pe);
    const jEnd = Math.min(Math.ceil(dInner / Pe), Math.ceil(D / Pe));
    const thr = getThreshold(st);
    const gam = Math.pow(4, (0.5 - st.density / 100) * 2);
    const kGain = 1 + 9 * Math.pow(1 - st.softness / 100, 2);
    const gain = x => x < 0.5 ? 0.5 * Math.pow(2 * x, kGain) : 1 - 0.5 * Math.pow(2 - 2 * x, kGain);
    // fullK: how wide a pixel must be to fill its cell; areaK: width for the same area as a square.
    // a rounded square fills its cell once its corners meet (≈1.08 at 12% corners) and loses only its
    // corners' area, so for a given tone it covers the same area a circle did
    const rK = ROUNDED_CORNER;
    const fullK = { square: 1, circle: 1.42, rounded: 1 / (1 - rK * (2 - Math.SQRT2)), diamond: 2, cross: 1.25 }[shape];
    const areaK = { square: 1, circle: 1.128, rounded: 1 / Math.sqrt(1 - (4 - Math.PI) * rK * rK), diamond: 1.414, cross: 1.342 }[shape];
    const fBase = Math.min(1, Math.pow(sizeD / (pd * areaK), 2));
    const eN = new Float32Array(nI), ew = 90 * sc, wf = 1 / (28 * sc);
    for (let i = 0; i < nI; i++) eN[i] = fbm1(((i + 0.5) * Pe) / ew, seed + 101);
    eBand = clamp(extD + Math.round(jEnd * pd), 0, extD + DD);

    const GS = 4, gd0 = Math.floor((jStart * Pe) / GS) - 1;
    const gNu = Math.ceil(L / GS) + 2, gNd = Math.max(2, Math.ceil(((jEnd - jStart) * Pe) / GS) + 3);
    let warpGrid = null;
    if (orgMax) {
      warpGrid = new Float32Array(gNu * gNd);
      for (let gd = 0; gd < gNd; gd++) for (let gu = 0; gu < gNu; gu++)
        warpGrid[gd * gNu + gu] = fbm2(gu * GS * wf, (gd0 + gd) * GS * wf, seed + 131);
    }
    const warpAt = (u, d) => {
      const fu = u / GS, fd = d / GS - gd0, iu = Math.floor(fu), id = Math.floor(fd), tu = fu - iu, td = fd - id;
      const k = id * gNu + iu, a = warpGrid[k], b = warpGrid[k + 1], c2 = warpGrid[k + gNu], d2 = warpGrid[k + gNu + 1];
      return a + (b - a) * tu + (c2 - a) * td + (a - b - c2 + d2) * tu * td;
    };
    // hover motion with round pixels: circles stay on their grid cells and only their radius
    // changes — a dot grows from / shrinks to nothing instead of popping, dense dots swell into
    // overlapping circles instead of square tiles, and the first rows of the solid side are
    // overlapping circles too, so every gap is rounded and the dots merge into the photo without
    // a seam. k = 0 uses the still path below.
    const animRound = mk > 0 && (shape === 'circle' || shape === 'rounded' || shape === 'diamond');
    const soft = Math.max(1e-3, 0.14 * Math.min(1, mk * 3));   // how gradually a dot appears
    const COVER = pd * fullK * 1.06;                              // a circle this wide fills its whole cell
    const rim = (2.2 * Pe) / depth;                               // solid-side rows drawn as circles
    const reachOut = depth / 2 + WARP * depth * orgMax + (det > 0 ? R : 0);
    const reachIn = depth / 2 + WARP * depth * orgMax + (det > 0 ? R * 0.5 : 0);

    for (let i = 0; i < nI; i++) {
      const u0 = Math.round(i * pd), u1 = Math.min(LD, Math.round((i + 1) * pd));
      const u = (i + 0.5) * Pe, cu = (u0 + u1) / 2;
      // the wave: a smooth sine travelling along the edge, one cycle per MOTION.period seconds
      const mid = c + A * eN[i] + (mk ? drift * Math.sin(TAU * (u / MOTION.wavelength - time / MOTION.period)) : 0);
      const j0 = Math.max(jStart, Math.floor((mid - reachOut) / Pe));
      const j1 = Math.min(jEnd, Math.ceil((mid + reachIn) / Pe));
      if (j1 < jEnd) rect(u0, u1, extD + Math.round(Math.max(j1, jStart) * pd), eBand, 255);
      for (let j = j0; j < j1; j++) {
        const e0 = extD + Math.round(j * pd), e1 = extD + Math.round((j + 1) * pd);
        const d = (j + 0.5) * Pe, ce = (e0 + e1) / 2;
        let x = (d - mid) / depth + 0.5;
        let o = 0;
        if (dist === 'organic') o = 1;
        else if (dist === 'mixed') o = 1 - smoothstep(0, 1, gain(clamp(x, 0, 1)));
        if (o > 0) x += warpAt(u, d) * WARP * o;

        if (animRound) {
          if (x <= 0) {                                            // strays: fade in / out
            if (det > 0) {
              const p = det * 0.15 * Math.exp(-(-x * depth) / (R * 0.35));
              const f = clamp((p - hash(i, j, seed + 151)) / (p * 0.6 + 1e-6), 0, 1);
              if (f > 0) addDot(cu, ce, sizeD * Math.sqrt(f), 0.5, op, false, true);
            }
            continue;
          }
          if (x >= 1) {
            if (x < 1 + rim) addDot(cu, ce, COVER, 0.5, 1, false, true);
            else rect(u0, u1, e0, e1, 255);
            if (det > 0) {                                         // round specks in the solid, fading
              const p = det * 0.1 * Math.exp(-((x - 1) * depth) / (R * 0.3));
              const f = clamp((p - hash(i, j, seed + 157)) / (p * 0.6 + 1e-6), 0, 1);
              if (f > 0) addDot(cu, ce, sizeD * Math.sqrt(f), 0.5, 1, true, true);
            }
            continue;
          }
          let t = gain(x);
          if (gam !== 1) t = Math.pow(t, gam);
          let th = thr(i, j);
          if (o > 0) th += (hash(i, j, seed + 163) - th) * 0.35 * o;
          let aOn = fBase * (1 - sv) + t * sv;
          if (aOn < 1e-4) continue;
          const q = t >= aOn ? 1 : t / aOn;
          const on = clamp((q - th) / soft + smoothstep(0.9, 1, t), 0, 1);   // 0 → 1 as the dot appears
          if (on <= 0) continue;
          if (t > aOn) aOn = t;
          let sz = pd * Math.sqrt(aOn) * areaK;
          if (rn > 0 && o > 0) sz *= 1 + (hash(i, j, seed + 167) - 0.5) * 0.35 * rn * o;
          if (t > 0.9) sz = Math.max(sz, pd * fullK * smoothstep(0.9, 1, t));
          const cover = clamp((smoothstep(0.85, 1, t) - hash(i, j, seed + 191)) / soft, 0, 1);   // where the still pattern uses a tile
          sz += Math.max(0, COVER - sz) * cover;
          sz *= Math.sqrt(on);
          let ju = 0, je = 0;
          if (o > 0 && spD > 0) { ju = (hash(i, j, seed + 171) - 0.5) * spD * 0.9 * o; je = (hash(i, j, seed + 173) - 0.5) * spD * 0.9 * o; }
          addDot(cu + ju, ce + je, sz, 0.5, op + (1 - op) * Math.pow(t, 1.5), false, true);
          continue;
        }

        if (x <= 0) {
          if (det > 0 && hash(i, j, seed + 151) < det * 0.15 * Math.exp(-(-x * depth) / (R * 0.35))) {
            addDot(cu, ce, sizeD, hash(i, j, seed + 181), op, false);
          }
          continue;
        }
        if (x >= 1) {
          rect(u0, u1, e0, e1, 255);
          if (det > 0 && hash(i, j, seed + 157) < det * 0.1 * Math.exp(-((x - 1) * depth) / (R * 0.3))) {
            addDot(cu, ce, sizeD, hash(i, j, seed + 181), 1, true);
          }
          continue;
        }

        let t = gain(x);
        if (gam !== 1) t = Math.pow(t, gam);
        let th = thr(i, j);
        if (o > 0) th += (hash(i, j, seed + 163) - th) * 0.35 * o;

        let aOn = fBase * (1 - sv) + t * sv;
        if (aOn < 1e-4) continue;
        const q = t >= aOn ? 1 : t / aOn;
        if (th >= q) continue;
        if (t > aOn) aOn = t;
        let s = pd * Math.sqrt(aOn) * areaK;
        if (rn > 0 && o > 0) s *= 1 + (hash(i, j, seed + 167) - 0.5) * 0.35 * rn * o;
        if (t > 0.9) s = Math.max(s, pd * fullK * smoothstep(0.9, 1, t));
        const a = op + (1 - op) * Math.pow(t, 1.5);
        const rr = hash(i, j, seed + 181);
        const tileUp = shape === 'square' ? Math.floor(s + rr) >= Math.min(u1 - u0, e1 - e0)
          : t > 0.85 && hash(i, j, seed + 191) < smoothstep(0.85, 1, t);
        if (tileUp) { rect(u0, u1, e0, e1, Math.round(a * 255)); continue; }
        let ju = 0, je = 0;
        if (o > 0 && spD > 0) { ju = (hash(i, j, seed + 171) - 0.5) * spD * 0.9 * o; je = (hash(i, j, seed + 173) - 0.5) * spD * 0.9 * o; }
        addDot(cu + ju, ce + je, s, rr, a, false);
      }
    }
    for (const [u0, u1, e0, e1] of holeRects) {
      let [x0, y0, x1, y1] = toXY(u0, u1, e0, e1);
      x0 = clamp(x0, 0, CW); x1 = clamp(x1, 0, CW); y0 = clamp(y0, 0, CH); y1 = clamp(y1, 0, CH);
      for (let y = y0; y < y1; y++) buf.fill(0, y * CW + x0, y * CW + x1);
    }
  }

  /* paint: pixels as a mask, then the photograph inside them */
  if (!T.imgData || T.imgData.width !== CW || T.imgData.height !== CH) T.imgData = new ImageData(CW, CH);
  const img = T.imgData, px32 = new Uint32Array(img.data.buffer);
  const [bx0, by0, bx1, by1] = toXY(0, LD, 0, eBand);
  for (let y = by0; y < by1; y++) for (let k = y * CW + bx0, end = y * CW + bx1; k < end; k++) px32[k] = (buf[k] << 24) >>> 0;
  if (bx1 > bx0 && by1 > by0) ctx.putImageData(img, 0, 0, bx0, by0, bx1 - bx0, by1 - by0);
  const [sx0, sy0, sx1, sy1] = toXY(0, LD, eBand, extD + DD);
  ctx.fillStyle = '#000';
  if (sx1 > sx0 && sy1 > sy0) ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
  if (nPath) {
    for (let b = 1; b < NB; b++) { ctx.globalAlpha = b / (NB - 1); ctx.fill(buckets[b]); }
    ctx.globalAlpha = 1;
  }
  if (nHolePath) { ctx.globalCompositeOperation = 'destination-out'; ctx.fill(holePath); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(photoLayer(T, { CW, CH, extD, LD, DD, orient, vertical }), 0, 0);
  ctx.globalCompositeOperation = 'source-over';
}

/* the photo, cover-fitted like object-fit: cover + the card's framing (position + zoom),
   mirrored into the strip that reaches towards the text */
function photoLayer(T, g) {
  const im = T.img;
  const bx = g.orient === 'left' ? g.extD : 0, by = g.orient === 'top' ? g.extD : 0;
  const bw = g.vertical ? g.LD : g.DD, bh = g.vertical ? g.DD : g.LD;
  const k = Math.max(bw / im.naturalWidth, bh / im.naturalHeight) * (T.zoom || 1);   // cover, then the card's zoom
  const pw = Math.round(im.naturalWidth * k), ph = Math.round(im.naturalHeight * k);
  const [fx, fy] = T.focus;
  const px = bx + Math.round((bw - pw) * fx), py = by + Math.round((bh - ph) * fy);
  const src = photoSource(T, pw, ph);
  const key = [g.CW, g.CH, px, py, pw, ph, g.orient, T.version].join('|');
  const Lc = T.layer;
  if (T.layerKey === key) return Lc;
  T.layerKey = key;
  Lc.width = g.CW; Lc.height = g.CH;
  const x = Lc.getContext('2d');
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  x.drawImage(src, px, py, pw, ph);
  const mirror = (clip, tx, ty, sx, sy) => { x.save(); x.beginPath(); x.rect(...clip); x.clip(); x.translate(tx, ty); x.scale(sx, sy); x.drawImage(src, px, py, pw, ph); x.restore(); };
  if (g.orient === 'top' && py > 0) mirror([0, 0, g.CW, py], 0, 2 * py, 1, -1);
  if (g.orient === 'bottom' && py + ph < g.CH) mirror([0, py + ph, g.CW, g.CH - py - ph], 0, 2 * (py + ph), 1, -1);
  if (g.orient === 'left' && px > 0) mirror([0, 0, px, g.CH], 2 * px, 0, -1, 1);
  if (g.orient === 'right' && px + pw < g.CW) mirror([px + pw, 0, g.CW - px - pw, g.CH], 2 * (px + pw), 0, -1, 1);
  return Lc;
}

// an exact-size, high-quality downscale of the photo (made once per size), the <img> until then
function photoSource(T, pw, ph) {
  const k = pw + 'x' + ph;
  if (T.bitmaps.has(k)) return T.bitmaps.get(k);
  if (!T.pending.has(k) && 'createImageBitmap' in window && pw * ph <= 24e6) {
    T.pending.add(k);
    createImageBitmap(T.img, { resizeWidth: pw, resizeHeight: ph, resizeQuality: 'high' }).then(bmp => {
      T.bitmaps.forEach(b => b.close && b.close());
      T.bitmaps.clear(); T.bitmaps.set(k, bmp);
      T.version++; queue(T);
    }).catch(() => {}).finally(() => T.pending.delete(k));
  }
  return T.img;
}

/* ---------- scheduling: one frame, only targets whose inputs changed ---------- */
const targets = new Set(), dirty = new Set();
let raf = 0;
function queue(T) { dirty.add(T); if (!raf) raf = requestAnimationFrame(flush); }
function flush() {
  raf = 0;
  const list = [...dirty]; dirty.clear();
  list.forEach(T => { if (T.media.isConnected) render(T); else targets.delete(T); });
}
const ro = 'ResizeObserver' in window ? new ResizeObserver(entries => entries.forEach(e => e.target.__dither && queue(e.target.__dither))) : null;
window.addEventListener('resize', () => targets.forEach(queue));

const parseFocus = pos => {
  const p = (pos || '').trim().split(/\s+/).map(v => parseFloat(v));
  return [isFinite(p[0]) ? p[0] / 100 : 0.5, isFinite(p[1]) ? p[1] / 100 : 0.5];
};

/* attach the effect to one image box */
function attach(media, settings = CARD_SETTINGS) {
  const img = media.querySelector('img');
  if (!img || media.__dither) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'feature-card__dither';
  canvas.setAttribute('aria-hidden', 'true');
  const T = { media, img, canvas, st: settings, layer: document.createElement('canvas'), layerKey: '', lastKey: '',
              version: 0, ready: false, motion: { k: 0, amt: 0, target: 0, time: 0, speed: 1, intensity: 1, fade: 600, raf: 0, last: 0 }, bitmaps: new Map(), pending: new Set(), focus: parseFocus(img.style.objectPosition) };
  media.__dither = T;
  media.append(canvas);
  media.classList.add('has-dither');
  const giveUp = () => { media.classList.remove('has-dither'); canvas.remove(); targets.delete(T); };
  const go = () => (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => {
    if (!img.naturalWidth) return giveUp();
    T.ready = true; T.version++; queue(T);
  });
  if (img.complete && img.naturalWidth) go();
  else { img.addEventListener('load', go, { once: true }); img.addEventListener('error', giveUp, { once: true }); }
  targets.add(T);
  const card = media.closest('.feature-card');
  if (card) {
    card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover(T, card, true); });
    card.addEventListener('pointerleave', () => hover(T, card, false));
    card.addEventListener('transitionend', () => queue(T));   // re-align to the pixel grid once the lift settles
  }
  if (ro) {
    ro.observe(media);
    const copy = media.closest('.feature-card')?.querySelector('.feature-card__copy');
    if (copy) { copy.__dither = T; ro.observe(copy); }   // text reflow changes the gap
  }
}

/* ---------- hover: animate only the hovered card, stop when it has settled ---------- */
const canAnimate = () => matchMedia('(hover: hover) and (pointer: fine)').matches
  && !matchMedia('(prefers-reduced-motion: reduce)').matches;

function cssNum(el, name, fallback) {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  if (!v) return fallback;
  const n = parseFloat(v);
  return !isFinite(n) ? fallback : /ms$/.test(v) ? n : /s$/.test(v) ? n * 1000 : n;
}

function hover(T, card, on) {
  const m = T.motion;
  if (on) {
    if (!canAnimate()) return;
    m.speed = cssNum(card, '--fc-dither-hover-speed', 1);
    m.intensity = cssNum(card, '--fc-dither-hover-intensity', 1);
    m.fade = Math.max(1, cssNum(card, '--fc-dither-hover-fade', 600));
  }
  m.target = on ? 1 : 0;
  if (!m.raf && (m.target || m.amt)) { m.last = performance.now(); m.raf = requestAnimationFrame(now => tick(T, now)); }
}

function tick(T, now) {
  const m = T.motion;
  const dt = Math.min(64, now - m.last); m.last = now;
  const step = dt / m.fade;
  m.amt = m.target > m.amt ? Math.min(m.target, m.amt + step) : Math.max(m.target, m.amt - step);
  m.time += (dt / 1000) * m.speed;
  m.k = smoothstep(0, 1, m.amt) * m.intensity;
  render(T, true);
  if (m.amt === m.target && m.target === 0) { m.raf = 0; m.k = 0; return; }   // settled: back to the still pattern
  m.raf = requestAnimationFrame(n => tick(T, n));
}

window.PixelDither = { attach, settings: CARD_SETTINGS, motion: MOTION };

if (window.FeatureCards) {
  FeatureCards.addMediaEffect((media, card) => { if (!card || card.dither !== false) attach(media); });
}
})();
