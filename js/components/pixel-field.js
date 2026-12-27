/* ============================================================
   pixel field — builds the pastel pixels round a shortened message
   card and plays the celebration (how it works, step 05).
   styles + colours: css/components/pixel-field.css

   driven by the how it works events, like the message thread:
     hiw:mount  → build the pixels, start state
     hiw:play   → after a beat, shorten the card and bring the pixels in;
                  once they're in, the css keeps them gently moving
     hiw:pause  → cancel, back to the start state (replays next time)
   with reduced motion it goes straight to the final state, held still.

   the pattern is seeded, so it's the same every time; it's rebuilt only
   when the frame changes size. each pixel's motion (drift direction and
   distance, timings) is picked once here and handed to the css as
   custom properties; nothing runs per animation frame.

   the motion also stops while the frame is off screen, and a
   [data-pixel-toggle] button pauses / resumes it. must load before
   js/sections/how-it-works.js.
   ============================================================ */

(() => {
  /* ---- settings ---- */
  const COLS          = 30;    // pixels across the frame (cell size = frame width / COLS)
  const SIZE_MIN      = .5;    // pixel size, as a share of its cell…
  const SIZE_MAX      = .85;
  const GAP           = 2;     // px kept clear between the pixels and the card
  const NEAR_DENSITY  = .92;   // chance of a pixel right at the card's edge…
  const FAR_DENSITY   = .05;   // …and at the frame's edge
  const FALLOFF       = 1.4;   // how quickly it thins out (higher = tighter round the card)
  const DRIFT_MS      = [2600, 4800];   // one drift out (then back), per pixel: shortest–longest
  const DIM_MS        = [2000, 4500];   // one dim down (then back up), per pixel
  const OFFSET_MS     = 3000;           // the most a pixel's motion is held back, so they're out of step
  /* how far they drift, how much they dim, how fast the colours flow: css/components/pixel-field.css */
  const SPREAD_MS     = 520;   // pixels appear from the card outwards over this long
  const SHRINK_DELAY  = 250;   // after the step starts, before the card shortens
  const SEED          = 7;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = window.hiwClock;   /* shared playback clock (js/components/hiw-clock.js): pauses with the section */
  const timers = new WeakMap();

  /* small seeded random number generator (mulberry32) */
  const rng = seed => () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const between = (r, [lo, hi]) => Math.round(lo + r * (hi - lo));
  let paused = false;                              // the pause control's state, for frames mounted later

  /* the card's short size, measured without animating anything */
  function finalCard(frame, card) {
    frame.classList.add('no-trans', 'is-measuring');
    const f = frame.getBoundingClientRect(), c = card.getBoundingClientRect();
    frame.classList.remove('is-measuring');
    void frame.offsetHeight;                       // settle back before transitions return
    frame.classList.remove('no-trans');
    return { W: f.width, H: f.height, cw: c.width, ch: c.height };
  }

  function build(frame) {
    const field = frame.querySelector('[data-pixel-field]');
    const card  = frame.querySelector('.msg-card');
    if (!field || !card) return;
    const { W, H, cw, ch } = finalCard(frame, card);
    if (!W || !H) return;

    const cell = W / COLS, rows = Math.round(H / cell);
    const mx = Math.max((W - cw) / 2, 1), my = Math.max((H - ch) / 2, 1);
    const rand = rng(SEED);
    const moves = rng(SEED + 1);                   // motion has its own sequence, so the layout never changes
    let html = '';

    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < COLS; i++) {
        const r = [rand(), rand(), rand(), rand(), rand(), rand()];   // same numbers per cell every build
        const x = (i + .5) * cell, y = (j + .5) * (H / rows);
        const size = cell * (SIZE_MIN + r[1] * (SIZE_MAX - SIZE_MIN));
        const dx = Math.max(0, Math.abs(x - W / 2) - cw / 2);
        const dy = Math.max(0, Math.abs(y - H / 2) - ch / 2);
        const clear = size / 2 + GAP;
        if (dx < clear && dy < clear) continue;                         // would touch the card
        const dist = Math.min(Math.max(dx / mx, dy / my), 1);            // 0 at the card's edge → 1 at the frame's
        if (r[0] > FAR_DENSITY + (NEAR_DENSITY - FAR_DENSITY) * Math.pow(1 - dist, FALLOFF)) continue;

        const a = ((.5 + .5 * r[2]) * (1 - .5 * dist)).toFixed(2);
        const d = Math.round(dist * SPREAD_MS + r[3] * 160);
        /* motion: a direction, a distance of .5–1.5× --px-drift, and its own timings */
        const m = [moves(), moves(), moves(), moves(), moves(), moves()];
        const angle = m[0] * Math.PI * 2, reach = .5 + m[1];
        html += `<i style="--x:${(x - size / 2).toFixed(1)}px;--y:${(y - size / 2).toFixed(1)}px;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;--a:${a};--d:${d}ms;`
          + `--dx:${(Math.cos(angle) * reach).toFixed(2)};--dy:${(Math.sin(angle) * reach).toFixed(2)};`
          + `--dd:${between(m[2], DRIFT_MS)}ms;--do:${Math.round(m[3] * OFFSET_MS)}ms;--fd:${between(m[4], DIM_MS)}ms;--fo:${Math.round(m[5] * OFFSET_MS)}ms"></i>`;
      }
    }
    field.style.setProperty('--fw', `${W}px`);     // the size of the gradient each pixel shows a slice of
    field.style.setProperty('--fh', `${H}px`);
    field.innerHTML = html;
  }

  function cancel(frame) { clock.clearTimeout(timers.get(frame)); }
  function reset(frame) {
    cancel(frame);
    frame.classList.toggle('is-on', reduce.matches);
  }
  function play(frame) {
    reset(frame);
    if (reduce.matches) return;
    timers.set(frame, clock.setTimeout(() => frame.classList.add('is-on'), SHRINK_DELAY));
  }

  /* rebuild when a frame changes size (resize, or moving between panel and phone frame) */
  const pending = new Set();
  let queued = false;
  const flush = () => { queued = false; pending.forEach(build); pending.clear(); };
  const sizes = 'ResizeObserver' in window
    ? new ResizeObserver(entries => { entries.forEach(e => pending.add(e.target)); if (!queued) { queued = true; requestAnimationFrame(flush); } })
    : null;

  /* off screen: hold the motion still (step 05 not being the active step is handled by how-it-works.css) */
  const onScreen = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => entries.forEach(e => e.target.classList.toggle('is-offscreen', !e.isIntersecting)))
    : null;

  /* the pause control */
  const toggles = [...document.querySelectorAll('[data-pixel-toggle]')];
  function setPaused(on) {
    paused = on;
    document.querySelectorAll('.msg-frame--celebrate').forEach(f => f.classList.toggle('is-paused', on));
    toggles.forEach(b => {
      b.classList.toggle('is-paused', on);       // the label says what it does next, so no aria-pressed
      const text = b.querySelector('[data-pixel-toggle-label]');
      if (text) text.textContent = on ? 'play animation' : 'pause animation';
    });
  }
  toggles.forEach(b => {
    b.hidden = false;                              // it only works with the script, so it starts hidden
    b.addEventListener('click', () => setPaused(!paused));
  });

  const framesIn = e => e.target.querySelectorAll ? e.target.querySelectorAll('.msg-frame--celebrate') : [];
  document.addEventListener('hiw:mount', e => framesIn(e).forEach(f => {
    reset(f);
    f.classList.toggle('is-paused', paused);
    if (onScreen) onScreen.observe(f);
    if (sizes) sizes.observe(f); else build(f);
    if (document.fonts) document.fonts.ready.then(() => build(f));
  }));
  document.addEventListener('hiw:play',  e => framesIn(e).forEach(play));
  document.addEventListener('hiw:pause', e => framesIn(e).forEach(reset));
  reduce.addEventListener('change', () => document.querySelectorAll('.msg-frame--celebrate').forEach(reset));
})();
