/* ============================================================
   star field — fine pixel stars scattered round a section's content.
   markup: <div class="star-field" data-star-field aria-hidden="true"></div>
           inside the section's decorative layer (in the hero: .hero-sky).
   looks + twinkle timing: css/components/star-field.css

   - every star is built from square pixels (see SHAPES), drawn crisp on the
     screen's own pixel grid, with an optional soft halo round it.
   - positions are seeded: the same screen size gets the same sky on every visit.
     they're worked out once (and again only when the layer changes size or the
     fonts finish loading), never per frame.
   - the stars keep clear of the content: the box round the heading, text and
     button (measured from the page as it's drawn) plus PAD px is left empty, and
     over the next FADE px they thin out and dim, so the edge never shows.
   - most stars are still: they're drawn once onto one canvas. the few that
     twinkle each get a tiny canvas of their own that css fades slowly up and
     down (star-field.css), so nothing runs frame by frame in js.
   - twinkling stops while the section is off screen or the tab is hidden, and
     reduced motion shows every star still (the css turns the twinkle off).
   - decorative only: the layer is aria-hidden and takes no pointer or focus.
   ============================================================ */

(() => {
'use strict';

/* ================= settings ================= */

const SEED = 7;              // change for a different scatter

/* how many stars, how big a pixel is, and the clear space round the content — per screen size.
   density = stars per 100×100 px of sky (before the clear space round the content is taken out)
   pixel   = the size of one star pixel, in css px
   pad     = px round the content with no stars at all
   fade    = px beyond that over which the stars thin out and dim
   shares  = the mix of star shapes (see SHAPES); they're relative, so they needn't add to 1
   atLeast = the fewest of a shape, topped up if the mix alone lands fewer (small skies have few stars) */
const SCREENS = [
  { max: 720,      density: .75, pixel: 2, pad: 20, fade: 90,  shares: { dot: .64, glow: .24, cross: .085, big: .015, sparkle: .03 }, atLeast: { sparkle: 2 } },  // phone
  { max: 1100,     density: .7,  pixel: 2, pad: 36, fade: 140, shares: { dot: .58, glow: .25, cross: .1,  big: .03,  sparkle: .05 }, atLeast: { sparkle: 3 } },  // tablet
  { max: Infinity, density: .8,  pixel: 2, pad: 48, fade: 180, shares: { dot: .55, glow: .25, cross: .12, big: .03,  sparkle: .06 }, atLeast: { sparkle: 4 } },  // desktop
];

/* the star shapes. each is pixel art: one character per pixel, a digit is how bright that
   pixel is (1 = faint … 9 = full), a dot is empty. a letter (a = faint … i = full) is a
   pixel in the shape's tint colour instead of the star's own.
   tint    = optional: the colours its letter pixels can be (one picked per star, from COLOURS)
   core    = optional: the colour of its digit pixels, whatever colour the star picked (from COLOURS)
   scale   = pixel size, × the screen's pixel (a range: each star picks one)
   opacity = how bright the whole star is (a range)
   halo    = the soft glow round it: radius in css px and its strength (0–1); 0 = none
   pulse   = optional: always pulses (whatever TWINKLE.share says), with a soft glow (BLOOM)
             that swells and fades in time with it
   spacing = optional: the least px from another star of the same shape (and, for the clear
             ones, from any other clear one), so the big ones spread out
   clear   = only where the stars are at full density (well away from the content) */
const SHAPES = {
  dot:   { art: ['9'], scale: [.75, 1.5], opacity: [.3, .75], halo: 0 },                 // tiny square
  glow:  { art: ['9'], scale: [1.5, 2],   opacity: [.5, .9],  halo: { r: 7,  a: .2 } },  // square with a soft halo
  cross: { art: [                                                                        // small four-point cross
    '..2..',
    '..6..',
    '26962',
    '..6..',
    '..2..',
  ], scale: [1, 1], opacity: [.55, .9], halo: { r: 9, a: .16 }, spacing: 80, pulse: true },
  big:   { art: [                                                                        // bright core, long fading arms
    '......1......',
    '......2......',
    '......3......',
    '......5......',
    '......6......',
    '.....484.....',
    '1235689865321',
    '.....484.....',
    '......6......',
    '......5......',
    '......3......',
    '......2......',
    '......1......',
  ], scale: [1, 1], opacity: [.9, 1], halo: { r: 19, a: .3 }, clear: true, spacing: 320, pulse: true },   // was 11 pixels across, opacity .8–1, halo 16px at .24
  sparkle: { art: [                                                                      // large four-point star: a small white
    '......d......',                                                                     // core with a faint tinted step at its
    '......f......',                                                                     // corners, long tapering arms
    '......g......',
    '......h......',
    '.....b7b.....',
    '....b696b....',
    'dfgh79997hgfd',
    '....b696b....',
    '.....b7b.....',
    '......h......',
    '......g......',
    '......f......',
    '......d......',
  ], tint: ['lavender', 'silver', 'blueGrey'], core: 'white',
     scale: [1, 1.25], opacity: [.8, .95], halo: { r: 14, a: .16 }, clear: true, spacing: 220, pulse: true },   // was a 5-wide diamond core, opacity .85–1, halo 16px at .24
};

const GLOW = 1;              // all halos: × their strength (0 = no halos, 1.5 = half as strong again)

/* the colours, and how often each is picked (before the areas below add their own) */
const COLOURS = {
  white:     { hex: '#E8EDF5', weight: 3 },     // soft off-white
  silver:    { hex: '#B8C9DF', weight: 2.5 },   // cool silver-blue
  blueGrey:  { hex: '#8296B5', weight: 1.5 },   // muted blue-grey
  lavender:  { hex: '#B5ABC8', weight: 1.2 },   // pale lavender
  champagne: { hex: '#E2C7A8', weight: .4 },    // subtle warm champagne
};
/* areas of the sky that lean towards some colours: centre (x y as a share of the sky's
   width and height: 0 0 = top left), reach (same units) and the extra weight it adds at
   its centre, fading to none at its reach */
const COLOUR_AREAS = [
  { at: [.9, .1],  reach: .5,  add: { champagne: 6, white: 1 } },   // warm, by the amber galaxy (top right)
  { at: [.8, .92], reach: .45, add: { silver: 2.5, blueGrey: 2 } }, // cool, by the navy galaxy (bottom right)
  { at: [.1, .9],  reach: .45, add: { lavender: 3, blueGrey: 1 } }, // cool, by the purple galaxy (bottom left)
  { at: [.1, .1],  reach: .4,  add: { silver: 1.5, lavender: 1 } }, // by the pink-blue galaxy (top left)
];

const SPACING = 22;          // px: the least space between two stars (cluster members aside)
const CLUSTERS = .12;        // the chance a star gets a few close neighbours (2–4, within 14–42px)
const NEAR_CONTENT = .15;    // at the inner edge of the fade the stars are this sparse (0–1)…
const NEAR_DIM = .45;        // …and this bright (0–1, × their own brightness)

/* twinkling: share of the stars that pulse, one pulse's length (s, a range), and how far
   down they fade at their dimmest (a range: × their brightness). each pulses on its own
   clock, full → dim → full (star-field.css), so they never pulse together */
const TWINKLE = { share: .6, seconds: [3, 7], low: [.08, .3] };   // was .22 of the stars, 4–9s, .3–.6, then low .25–.55

/* the glow that breathes round the pulse: true stars (SHAPES): how far it reaches (× the
   shape's halo radius) and how strong it is at its brightest (0–1). it swells and fades
   with its star (star-field.css: star-bloom) */
const BLOOM = { reach: 1.9, strength: .5 };

/* the content to keep clear of, inside the section the layer belongs to */
const CONTENT = '.hero-copy h1, .hero-copy p, .hero-cta .btn';

/* ================= the rest ================= */

const fields = document.querySelectorAll('[data-star-field]');
if (!fields.length) return;

/* seeded random numbers: the same SEED, the same sky */
function random(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const between = (rnd, [a, b]) => a + (b - a) * rnd();

const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(',');
for (const c of Object.values(COLOURS)) c.rgb = rgb(c.hex);

/* the art, read once: each lit pixel as { x, y, a } */
for (const s of Object.values(SHAPES)) {
  s.cols = Math.max(...s.art.map(r => r.length));
  s.rows = s.art.length;
  s.cells = [];
  s.art.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch >= '1' && ch <= '9') s.cells.push({ x, y, a: +ch / 9 });
    else if (ch >= 'a' && ch <= 'i') s.cells.push({ x, y, a: (ch.charCodeAt(0) - 96) / 9, tint: true });
  }));
}

function pickWeighted(rnd, weights) {
  let total = 0;
  for (const k in weights) total += weights[k];
  let n = rnd() * total;
  for (const k in weights) { n -= weights[k]; if (n <= 0) return k; }
  return Object.keys(weights)[0];
}

function colourAt(rnd, nx, ny) {
  const w = {};
  for (const k in COLOURS) w[k] = COLOURS[k].weight;
  for (const area of COLOUR_AREAS) {
    const d = Math.hypot(nx - area.at[0], ny - area.at[1]);
    const t = Math.max(0, 1 - d / area.reach);
    if (t) for (const k in area.add) w[k] += area.add[k] * t;
  }
  return COLOURS[pickWeighted(rnd, w)].rgb;
}

/* how far a point is from the content box (0 inside it) */
function distanceTo(box, x, y) {
  const dx = Math.max(box.left - x, 0, x - box.right);
  const dy = Math.max(box.top - y, 0, y - box.bottom);
  return Math.hypot(dx, dy);
}

/* draw one star centred on (cx, cy), in device pixels */
function drawStar(ctx, star, cx, cy, dpr, alpha = star.opacity) {
  const shape = SHAPES[star.shape];
  const px = star.px;                                        // one star pixel, in device pixels
  if (shape.halo && GLOW > 0) {
    const r = shape.halo.r * dpr;
    const a = Math.min(1, shape.halo.a * GLOW) * alpha;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0,   `rgba(${star.rgb},${a})`);
    g.addColorStop(.35, `rgba(${star.rgb},${a * .4})`);
    g.addColorStop(1,   `rgba(${star.rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }
  const left = Math.round(cx - (shape.cols * px) / 2);
  const top  = Math.round(cy - (shape.rows * px) / 2);
  for (const c of shape.cells) {
    ctx.fillStyle = `rgba(${c.tint ? star.tintRgb : star.rgb},${c.a * alpha})`;
    ctx.fillRect(left + c.x * px, top + c.y * px, px, px);
  }
}

function setUp(field) {
  const host = field.closest('section') || field.parentElement;
  const still = document.createElement('canvas');
  still.className = 'star-field__still';
  field.appendChild(still);
  let lastW = 0, lastH = 0;

  function build() {
    const rect = field.getBoundingClientRect();
    const w = Math.round(rect.width), h = Math.round(rect.height);
    if (!w || !h || (w === lastW && h === lastH && field.dataset.built)) return;
    lastW = w; lastH = h;

    const screen = SCREENS.find(s => innerWidth <= s.max);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rnd = random(+field.dataset.seed || SEED);

    /* the content box, relative to the layer */
    const parts = [...host.querySelectorAll(CONTENT)].map(el => el.getBoundingClientRect()).filter(r => r.width);
    const box = parts.length ? {
      left:   Math.min(...parts.map(r => r.left))   - rect.left,
      right:  Math.max(...parts.map(r => r.right))  - rect.left,
      top:    Math.min(...parts.map(r => r.top))    - rect.top,
      bottom: Math.max(...parts.map(r => r.bottom)) - rect.top,
    } : null;

    /* how free a spot is: -1 = in the clear space, 0…1 across the fade, 1 = free */
    const freedom = (x, y) => {
      if (!box) return 1;
      const d = distanceTo(box, x, y) - screen.pad;
      return d < 0 ? -1 : Math.min(1, d / screen.fade);
    };

    const count = Math.round((w * h) / 10000 * screen.density);
    const stars = [];
    const tooClose = (x, y, gap) => stars.some(s => (s.x - x) ** 2 + (s.y - y) ** 2 < gap * gap);

    const place = (x, y, shapeName, gap) => {
      if (x < 6 || y < 6 || x > w - 6 || y > h - 6) return false;
      const f = freedom(x, y);
      if (f < 0) return false;
      if (rnd() > NEAR_CONTENT + (1 - NEAR_CONTENT) * f) return false;
      if (SHAPES[shapeName].clear && f < 1) shapeName = 'glow';
      if (tooClose(x, y, gap)) return false;
      const shape = SHAPES[shapeName];
      if (shape.spacing && stars.some(s => (s.shape === shapeName || (shape.clear && SHAPES[s.shape].clear))
        && (s.x - x) ** 2 + (s.y - y) ** 2 < shape.spacing ** 2)) return false;
      const scale = between(rnd, shape.scale);
      stars.push({
        x, y, shape: shapeName,
        px: Math.max(1, Math.round(screen.pixel * scale * dpr)),
        opacity: between(rnd, shape.opacity) * (NEAR_DIM + (1 - NEAR_DIM) * f),
        rgb: shape.core ? COLOURS[shape.core].rgb : colourAt(rnd, x / w, y / h),
        tintRgb: shape.tint ? COLOURS[shape.tint[Math.floor(rnd() * shape.tint.length)]].rgb : null,
        twinkle: shape.pulse || rnd() < TWINKLE.share,
      });
      return true;
    };

    for (let tries = 0; stars.length < count && tries < count * 60; tries++) {
      const x = rnd() * w, y = rnd() * h;
      if (!place(x, y, pickWeighted(rnd, screen.shares), SPACING)) continue;
      if (rnd() < CLUSTERS) {                                  // a few close neighbours
        const n = 2 + Math.floor(rnd() * 3);
        for (let i = 0; i < n && stars.length < count; i++) {
          const ang = rnd() * Math.PI * 2, dist = 14 + rnd() * 28;
          place(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist, rnd() < .8 ? 'dot' : 'glow', 9);
        }
      }
    }

    /* top up any shape the mix left short (only where it's fully clear of the content) */
    for (const [name, least] of Object.entries(screen.atLeast || {})) {
      let have = stars.filter(st => st.shape === name).length;
      for (let tries = 0; have < least && tries < 600; tries++) {
        const x = rnd() * w, y = rnd() * h;
        if (freedom(x, y) < 1) continue;
        if (place(x, y, name, SPACING)) have++;
      }
    }

    /* the still stars: one canvas */
    still.width = Math.round(w * dpr);
    still.height = Math.round(h * dpr);
    still.style.width = w + 'px';
    still.style.height = h + 'px';
    const ctx = still.getContext('2d');
    ctx.clearRect(0, 0, still.width, still.height);

    /* the twinkling ones: a tiny canvas each */
    field.querySelectorAll('.star-field__twinkle, .star-field__bloom').forEach(el => el.remove());
    const frag = document.createDocumentFragment();

    for (const s of stars) {
      const cx = Math.round(s.x * dpr), cy = Math.round(s.y * dpr);
      if (!s.twinkle) { drawStar(ctx, s, cx, cy, dpr); continue; }
      const shape = SHAPES[s.shape];
      const haloR = shape.halo ? shape.halo.r * dpr : 0;
      let size = Math.ceil(Math.max(shape.cols * s.px, shape.rows * s.px, haloR * 2)) + 4;
      size += size % 2;                                        // even, so the centre lands on a pixel
      const c = document.createElement('canvas');
      c.className = 'star-field__twinkle';
      c.width = c.height = size;
      c.style.width = c.style.height = size / dpr + 'px';
      c.style.left = (cx - size / 2) / dpr + 'px';
      c.style.top  = (cy - size / 2) / dpr + 'px';
      const dur = between(rnd, TWINKLE.seconds);
      const timing = [['--twinkle-dur', dur.toFixed(2) + 's'], ['--twinkle-delay', (-rnd() * dur).toFixed(2) + 's']];
      timing.forEach(([k, v]) => c.style.setProperty(k, v));
      c.style.setProperty('--twinkle-low', between(rnd, TWINKLE.low).toFixed(2));
      drawStar(c.getContext('2d'), s, size / 2, size / 2, dpr);

      /* the true stars: a soft glow behind, breathing in time with the star */
      if (shape.pulse && shape.halo && BLOOM.strength > 0) {
        const r = shape.halo.r * BLOOM.reach * dpr;
        let gs = Math.ceil(r * 2) + 4;
        gs += gs % 2;
        const g = document.createElement('canvas');
        g.className = 'star-field__bloom';
        g.width = g.height = gs;
        g.style.width = g.style.height = gs / dpr + 'px';
        g.style.left = (cx - gs / 2) / dpr + 'px';
        g.style.top  = (cy - gs / 2) / dpr + 'px';
        timing.forEach(([k, v]) => g.style.setProperty(k, v));
        const gx = g.getContext('2d');
        const a = Math.min(1, BLOOM.strength * GLOW) * s.opacity;
        const grad = gx.createRadialGradient(gs / 2, gs / 2, 0, gs / 2, gs / 2, r);
        grad.addColorStop(0,   `rgba(${s.rgb},${a})`);
        grad.addColorStop(.25, `rgba(${s.rgb},${a * .45})`);
        grad.addColorStop(.6,  `rgba(${s.rgb},${a * .12})`);
        grad.addColorStop(1,   `rgba(${s.rgb},0)`);
        gx.fillStyle = grad;
        gx.fillRect(0, 0, gs, gs);
        frag.appendChild(g);
      }
      frag.appendChild(c);
    }
    field.appendChild(frag);
    field.dataset.built = '1';
  }

  /* rebuild when the layer changes size (or the fonts change the content's size) */
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(build, 120); };
  new ResizeObserver(later).observe(field);
  document.fonts?.ready.then(() => { lastW = 0; build(); });
  build();

  /* no twinkling while it's off screen or the tab is hidden */
  let onScreen = true;
  const update = () => field.classList.toggle('is-paused', !onScreen || document.hidden);
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); }).observe(field);
  document.addEventListener('visibilitychange', update);
}

fields.forEach(setUp);
})();
