/* =========================================================================
   pixel slideshow — cycles a pixel reveal (js/components/pixel-reveal.js)
   through photos and patterns, changing each composition into the next with a
   pixel transition (square cells of the next one replace the current one in
   growing clusters).
   its settings (the order, the timings, autoplay): js/content/hero-slideshow.js,
   named by data-slideshow on the element (the hero: data-slideshow="heroSlideshow").

   one controller, one timer:
     · each slide stays displayMs, perfectly still, then changes into the next
       (transition: its own settings, separate from the patterns')
     · the next slide's photo starts loading while the current one shows (just
       that one, at the size the browser picks for the screen); if it isn't
       ready in time, the current slide stays until it is. one that fails is skipped
     · it pauses while the photo region is off screen or the tab is hidden (a
       transition in progress finishes at once), and carries on where it left off
     · reduced motion: it doesn't run. the first slide is shown, still; if the
       setting changes while the page is open, it stops (back to the first slide)
       or starts accordingly
   decorative, like the photo region itself (aria-hidden): nothing is announced
   and focus never moves. without javascript, or a canvas, the plain first photo
   stays (the page's <img>).
   ========================================================================= */

(() => {
'use strict';

const host = document.querySelector('[data-pixel-reveal][data-slideshow]');
const api = host?.pixelReveal;
if (!api?.show) return;                       // no canvas: the plain photo stays

const cfg = {
  autoplay: true, photos: [], patterns: [], displayMs: 4500,
  ...((window.UNCOOKED_CONTENT || {})[host.dataset.slideshow] || {}),
};
cfg.transition = { durationMs: 1100, cell: 1, cluster: 24, stagger: 0.6, direction: 'none', directionStrength: 0.35, seed: 1, ...(cfg.transition || {}) };
if (!cfg.autoplay) return;                    // standing still on the page's own photo + pattern
const P = cfg.photos.length, Q = cfg.patterns.length;
if (!P || !Q) return;

// slide n: the photos and the patterns each in their own order, so it takes
// lcm(photos, patterns) slides to come round to the start again
// (6 photos, 3 patterns: 6 slides; 4 and 3 would be 12)
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const cycle = (P * Q) / gcd(P, Q);
const slide = n => ({ photo: cfg.photos[n % P], pattern: cfg.patterns[n % Q] });

const REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)');
const failed = new Set();                     // photos that wouldn't load: skipped
let step = 0;                                 // the slide on screen
let phase = 'idle';                           // 'waiting' (on screen, counting down), 'loading', 'fading'
let timer = 0;
let left = cfg.displayMs;                     // how much longer the current slide stays
let since = 0;
let run = 0;                                  // bumped on every pause: stale steps stop
let onScreen = false;                         // until the observer says

const canPlay = () => cycle > 1 && !REDUCE.matches && onScreen && !document.hidden;

const preload = n => {
  const { photo } = slide(n);
  if (!failed.has(photo)) api.load(photo).catch(() => failed.add(photo));
};

// the slide on screen stays for `left` ms; meanwhile the next one's photo loads
function countdown() {
  phase = 'waiting';
  since = performance.now();
  clearTimeout(timer);
  timer = setTimeout(advance, left);
  preload(step + 1);
}

async function advance() {
  timer = 0;
  phase = 'loading';
  const mine = ++run;
  let n = step + 1;
  let image = null;
  for (let tries = 0; tries < cycle; tries++, n++) {     // the next slide whose photo loads
    const { photo } = slide(n);
    if (failed.has(photo)) continue;
    try { image = await api.load(photo); break; } catch { failed.add(photo); }
  }
  if (mine !== run) return;                   // paused meanwhile: it picks up from here
  if (!image) { phase = 'idle'; return; }     // nothing else will load: stay on this one
  const { photo, pattern } = slide(n);
  step = n % cycle;
  phase = 'fading';
  // a different (but repeatable) order each slide: the seed moves on with the slide
  await api.show(photo, pattern, image, { transition: { ...cfg.transition, seed: (cfg.transition.seed | 0) + step } });
  if (mine !== run) return;
  left = cfg.displayMs;
  countdown();
}

function pause() {
  clearTimeout(timer);
  timer = 0;
  run++;
  if (phase === 'waiting') left = Math.max(0, left - (performance.now() - since));
  else if (phase === 'fading') { api.finish(); left = cfg.displayMs; }
  else if (phase === 'loading') left = 0;     // go on as soon as it's back
  phase = 'idle';
}

function update() {
  if (!canPlay()) { if (phase !== 'idle') pause(); return; }
  if (phase !== 'idle') return;               // already going: never a second timer
  if (left > 0) countdown();
  else advance();
}

// back to the first slide, still (reduced motion)
function first() {
  step = 0;
  left = cfg.displayMs;
  const { photo, pattern } = slide(0);
  if (api.photo === photo && api.pattern === pattern) return;
  api.load(photo).then(image => { if (REDUCE.matches) api.show(photo, pattern, image); }).catch(() => {});
}

api.ready.then(() => {
  // the page should already show slide 0 (its <img>, data-photo, data-pattern); if not, start there
  const { photo, pattern } = slide(0);
  const start = api.photo === photo && api.pattern === pattern
    ? Promise.resolve()
    : api.load(photo).then(image => api.show(photo, pattern, image)).catch(() => {});

  start.then(() => {
    new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; update(); }).observe(host);
    document.addEventListener('visibilitychange', update);
    REDUCE.addEventListener('change', () => {
      if (REDUCE.matches) { pause(); first(); }
      else update();
    });
    update();
  });
});
})();
