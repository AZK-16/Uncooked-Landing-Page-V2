/* ============================================================
   our belief — copied from wireframes.html.
   1. scroll drives a left-to-right darkening of the copy, then flips to light
   2. grey logo circles trail the cursor in the light phase
   3. rough-notation circle (or underline) on "cooked" in the dark title
   4. rough-notation circles / underline in the body copy, synced to the reveal
   5. light-mode flowing dot field in two corners (gently breathing)
   6. light-mode radial halftone cursor trail
   ============================================================ */

/* ---- 1. scroll reveal + flip ---- */
(() => {
  const section = document.getElementById('our-belief');
  const copy    = document.getElementById('belief-copy');
  if (!section || !copy) return;
  const stage = section.querySelector('.belief-stage');

  /* split every paragraph into word spans so each can be lit individually.
     walks the text nodes (in reading order) so inline wrappers such as
     .belief-mark survive; whitespace is kept exactly as written. */
  const words = [];
  copy.querySelectorAll('p').forEach(p => {
    const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.append(document.createTextNode(part)); return; }
        const el = document.createElement('span');
        el.className = 'w';
        el.textContent = part;
        frag.append(el);
        words.push(el);
      });
      node.replaceWith(frag);
    });
  });

  const DIM     = 0.07;   /* starting opacity — keep in step with .belief-right .w in css/sections/belief.css */
  const FEATHER = 12;     /* words in the soft edge of the wipe */

  const stuckTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  const travel   = () => Math.max(section.offsetHeight - stage.offsetHeight, 1);

  /* the reveal finishes part-way down the section; the rest is the flip.
     the split comes from --reveal-scroll / --flip-scroll in css/sections/belief.css,
     so shortening either one moves the flip with it (was fixed at .70 / .76 / .72,
     tuned for 200svh + 90svh). the offsets are fractions of the whole scroll. */
  let REVEAL_END = 0.70, FLIP_AT = 0.76, FLIP_BACK = 0.72;
  function readSplit() {
    const cs = getComputedStyle(section);
    const r = parseFloat(cs.getPropertyValue('--reveal-scroll'));
    const f = parseFloat(cs.getPropertyValue('--flip-scroll'));
    if (!(r >= 0 && f > 0)) return;            /* both are svh: the units cancel */
    const split = r / (r + f);
    REVEAL_END = split + .01;
    FLIP_AT    = split + .07;
    FLIP_BACK  = split + .03;                  /* hysteresis, so the cross-fade can't flicker */
  }
  readSplit();
  let flipped = false;

  function update() {
    const top = section.getBoundingClientRect().top - stuckTop();
    const p   = Math.min(Math.max(-top / travel(), 0), 1);

    const rp   = Math.min(p / REVEAL_END, 1);
    const head = rp * (words.length + FEATHER);  /* leading edge of the wipe */
    for (let i = 0; i < words.length; i++) {
      const t = Math.min(Math.max((head - i) / FEATHER, 0), 1);
      words[i].style.opacity = (DIM + (1 - DIM) * t).toFixed(3);
    }

    if (!flipped && p >= FLIP_AT)      { flipped = true;  section.classList.add('is-flipped'); }
    else if (flipped && p < FLIP_BACK) { flipped = false; section.classList.remove('is-flipped'); }
  }

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { update(); ticking = false; });
  };

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { readSplit(); onScroll(); });   /* the split differs on phones */
  update();
})();

/* ---- 2. sticker cursor trail (light phase, side-by-side layout, mouse only) ----
   pixel stickers pop up along the cursor's path and fade away. decorative only:
   the layer is aria-hidden, every sticker has empty alt, nothing takes the pointer.
   runs on a device that hovers with a fine pointer, at any width (side by side or
   stacked), and not with reduced motion or forced colours. pauses (and clears)
   while text is being selected or the keyboard is in use. the "turn off stickers"
   button in the hint switches it off, remembered on this device.
   size, fade timing and rotation look: css/sections/belief.css (.belief-sticker). */
(() => {
  /* the stickers, picked at random (paths relative to index.html) */
  const STICKERS = [
    'assets/belief/bolt.webp',
    'assets/belief/megaphone.webp',
    'assets/belief/speech%20bubble.webp',
    'assets/belief/tea.webp',
    'assets/belief/uncooked%20pixelated.webp',
    'assets/belief/verified.webp'
  ];
  const SPACING      = 130;   /* px between stickers along the cursor's path — always the same gap */
  const MAX_PER_MOVE = 6;     /* most stickers laid in one mouse event (throttle for very fast flicks) */
  const MAX_STICKERS = 10;    /* on screen at once; past this, the oldest fades out quickly to make room */
  const MAKE_ROOM_MS = 180;   /* how fast that oldest one fades */
  const MAX_ROTATION = 14;    /* each sticker is tilted at random, ± this many degrees */
  const STORE_KEY    = 'uncooked:belief-stickers';   /* remembers "turn off" */

  const section = document.getElementById('our-belief');
  const stage   = section && section.querySelector('.belief-stage');
  if (!stage) return;
  const hint   = section.querySelector('.belief-hint');
  const toggle = section.querySelector('.belief-hint__toggle');

  /* when the trail can run at all: a real mouse, motion welcome — any width
     (stacked too). touch-only screens get just the still stickers. */
  const CAN = matchMedia('(hover: hover) and (pointer: fine) ' +
                         'and (prefers-reduced-motion: no-preference) and (forced-colors: none)');

  const layer = document.createElement('div');
  layer.className = 'belief-trail';
  layer.setAttribute('aria-hidden', 'true');
  stage.prepend(layer);

  /* exclusion zone: the box round the light-phase heading, paragraph and CTA,
     handed to the layer's mask as px from the stage's top-left (padding + feather
     are in css/sections/belief.css, .belief-trail). measured only when something
     resizes — the viewport or zoom, the stage, the content; never per frame.
     if it isn't on screen, it's parked far away. */
  const q = sel => [...section.querySelectorAll(sel)];
  const zones = [
    { el: layer, parts: q('.belief-phase.is-light .belief-left h2, .belief-phase.is-light .belief-right p, .belief-phase.is-light .belief-cta .btn') },
  ];
  let fitFrame = 0;
  const fitZone = () => {
    if (fitFrame) return;
    fitFrame = requestAnimationFrame(() => {
      fitFrame = 0;
      const s = stage.getBoundingClientRect();
      const px = n => n.toFixed(1) + 'px';
      for (const z of zones) {
        let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
        for (const el of z.parts) {
          const g = el.getBoundingClientRect();
          if (!g.width || !g.height) continue;      /* not laid out (e.g. hidden) */
          l = Math.min(l, g.left); t = Math.min(t, g.top);
          r = Math.max(r, g.right); b = Math.max(b, g.bottom);
        }
        const off = l === Infinity;                 /* nothing to protect: park the hole off screen */
        z.el.style.setProperty('--ex-l', off ? '-9999px' : px(l - s.left));
        z.el.style.setProperty('--ex-r', off ? '-9999px' : px(r - s.left));
        z.el.style.setProperty('--ex-t', off ? '-9999px' : px(t - s.top));
        z.el.style.setProperty('--ex-b', off ? '-9999px' : px(b - s.top));
      }
    });
  };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(fitZone);
    ro.observe(stage);
    zones.forEach(z => z.parts.forEach(el => ro.observe(el)));
  }
  addEventListener('resize', fitZone, { passive: true });
  if (document.fonts) document.fonts.ready.then(fitZone);
  fitZone();

  let userOff = false;
  try { userOff = localStorage.getItem(STORE_KEY) === 'off'; } catch (e) { /* storage blocked: default on */ }

  let loaded = false;
  const preload = () => {   /* fetched only once the trail can actually be seen */
    if (loaded) return; loaded = true;
    STICKERS.forEach(src => { const i = new Image(); i.decoding = 'async'; i.src = src; });
  };

  const active  = () => CAN.matches && !userOff;
  const clear   = () => layer.replaceChildren();
  let lx = null, ly = null, lastPick = -1, paused = false;

  function render() {
    const on = active();
    section.classList.toggle('has-trail', CAN.matches);        /* hint shown only where the trail can run (and side by side, in CSS) */
    section.classList.toggle('trail-off', CAN.matches && userOff);
    if (toggle) toggle.textContent = userOff ? 'turn stickers on' : 'turn off stickers';
    if (!on) { clear(); lx = ly = null; }
    if (on && section.classList.contains('is-flipped')) preload();
  }

  /* at the limit, the oldest sticker still on screen fades out fast (no sudden pop) */
  function makeRoom() {
    const live = layer.querySelectorAll('.belief-sticker:not(.is-leaving)');
    if (live.length < MAX_STICKERS) return;
    const old = live[0];
    old.classList.add('is-leaving');
    const fade = old.animate([{ opacity: getComputedStyle(old).opacity }, { opacity: 0 }],
                             { duration: MAKE_ROOM_MS, easing: 'ease-out', fill: 'forwards' });
    fade.onfinish = () => old.remove();
  }

  function spawn(x, y) {
    makeRoom();
    let pick = Math.floor(Math.random() * STICKERS.length);
    if (STICKERS.length > 1 && pick === lastPick) pick = (pick + 1) % STICKERS.length;   /* no repeats in a row */
    lastPick = pick;

    const img = document.createElement('img');
    img.className = 'belief-sticker';
    img.src = STICKERS[pick];
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    img.style.left = x + 'px';
    img.style.top  = y + 'px';
    img.style.setProperty('--sticker-rot', ((Math.random() * 2 - 1) * MAX_ROTATION).toFixed(1) + 'deg');
    img.addEventListener('animationend', () => img.remove());
    layer.appendChild(img);
  }

  section.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || !active()) return;
    if (!section.classList.contains('is-flipped')) { lx = ly = null; return; }
    if (e.buttons) { clear(); lx = ly = null; return; }   /* dragging = selecting text */
    paused = false;                                         /* the mouse is back after keyboard use */
    const sel = getSelection();
    if (sel && !sel.isCollapsed) return;                    /* text is selected: leave it readable */

    const r = stage.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return;   /* outside the pinned stage */
    preload();

    /* first sticker goes right under the cursor */
    if (lx === null) { spawn(x, y); lx = x; ly = y; return; }

    /* then one every SPACING px along the path travelled since the last one,
       so the gaps stay even however fast the mouse moves */
    const dx = x - lx, dy = y - ly, dist = Math.hypot(dx, dy);
    if (dist < SPACING) return;
    const steps = Math.floor(dist / SPACING);
    if (steps > MAX_PER_MOVE) {                       /* a huge flick: lay the last few, ending at the cursor */
      for (let i = MAX_PER_MOVE - 1; i >= 0; i--) {
        const t = 1 - (i * SPACING) / dist;
        spawn(lx + dx * t, ly + dy * t);
      }
      lx = x; ly = y; return;
    }
    for (let i = 1; i <= steps; i++) {
      const t = (i * SPACING) / dist;
      spawn(lx + dx * t, ly + dy * t);
    }
    lx += dx * (steps * SPACING) / dist;              /* carry the remainder into the next move */
    ly += dy * (steps * SPACING) / dist;
  }, { passive: true });

  /* cursor leaves the section: stop; the stickers already out fade on their own */
  section.addEventListener('pointerleave', () => { lx = ly = null; });

  /* keyboard use or a text selection: clear the stickers and hold off */
  addEventListener('keydown', () => { if (!paused) { paused = true; clear(); lx = ly = null; } });
  document.addEventListener('selectionchange', () => {
    const sel = getSelection();
    if (sel && !sel.isCollapsed) { clear(); lx = ly = null; }
  });

  /* back to dark: clear, and the next light phase starts a fresh trail */
  new MutationObserver(() => {
    if (!section.classList.contains('is-flipped')) { clear(); lx = ly = null; }
    else { fitZone(); if (active()) preload(); }
  }).observe(section, { attributes: true, attributeFilter: ['class'] });

  if (toggle) toggle.addEventListener('click', () => {
    userOff = !userOff;
    try { userOff ? localStorage.setItem(STORE_KEY, 'off') : localStorage.removeItem(STORE_KEY); } catch (e) {}
    render();
  });

  CAN.addEventListener('change', render);
  render();
})();

/* ---- 3. hand-drawn circle (or underline) on "cooked" (rough-notation) ----
   draws once, the first time the word is fully on screen.
   fully responsive: stroke + padding scale with the title's font size,
   and the mark is refitted every frame the word resizes or moves. */
(() => {
  /* turned off for now — set to true to bring the mark under "cooked" back */
  const ENABLED = false;
  if (!ENABLED) return;

  const word = document.getElementById('belief-cooked');
  if (!word || !window.RoughNotation) return;

  /* never annotate the same word twice (e.g. if this script is loaded again) */
  if (word.dataset.annotated) return;
  word.dataset.annotated = 'true';

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* experiment: 'circle' or 'underline' — switch back by changing this one word */
  const TYPE = 'underline';

  /* stroke / padding are the values at the full-size 66px desktop title;
     smaller titles get proportionally thinner, closer marks.
     circle padding is [top, right, bottom, left] — wider at the sides
     so the oval clears the letters */
  const BASE_FONT    = 66;
  const BASE_STROKE  = 1.5;
  const BASE_PADDING = TYPE === 'circle' ? [-9, 8, 0, 16] : 4;
  const round2 = n => Math.round(n * 100) / 100;
  const scale  = () => parseFloat(getComputedStyle(word).fontSize) / BASE_FONT;
  const scaledPadding = s =>
    Array.isArray(BASE_PADDING) ? BASE_PADDING.map(p => round2(p * s)) : round2(BASE_PADDING * s);

  const annotation = RoughNotation.annotate(word, {
    type: TYPE,
    color: '#E62B15',
    strokeWidth: BASE_STROKE,
    padding: BASE_PADDING,
    iterations: 3,
    animationDuration: 800,
  });

  /* set size via the library's own properties (re-renders if already showing) */
  const applySize = () => {
    const s = scale();
    annotation.strokeWidth = round2(BASE_STROKE * s);
    annotation.padding     = scaledPadding(s);
  };

  let observer = null;

  const draw = () => {
    if (annotation.isShowing()) return;
    applySize();
    annotation.animate = !reduceMotion.matches;   /* reduced motion: appears drawn, no animation */
    annotation.show();
    lastKey = layoutKey();
  };

  /* live refit — the library only refits 400ms after resizing stops,
     so redraw on the next frame whenever the word's size or place changes.
     re-renders reuse the same seed, so the line keeps its exact shape. */
  const layoutKey = () =>
    [getComputedStyle(word).fontSize, word.offsetLeft, word.offsetTop, word.offsetWidth, word.offsetHeight].join('|');
  let lastKey = '';
  let frame = 0;

  const refit = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!annotation.isShowing()) return;
      const key = layoutKey();
      if (key === lastKey) return;
      lastKey = key;
      const s = scale();
      const stroke = round2(BASE_STROKE * s), pad = scaledPadding(s);
      const sameSize = stroke === annotation.strokeWidth &&
        JSON.stringify(pad) === JSON.stringify(annotation.padding);
      if (!sameSize) applySize();   /* setters redraw */
      else annotation.show();       /* same size, moved: redraw */
    });
  };

  const ro = 'ResizeObserver' in window ? new ResizeObserver(refit) : null;
  if (ro) ro.observe(word);
  addEventListener('resize', refit, { passive: true });

  /* wait for the webfont so the first draw measures the final word width */
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();

  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      observer.disconnect();
      observer = null;
      fontsReady.then(draw);
    }, { threshold: 1 });
    observer.observe(word);
  } else {
    fontsReady.then(draw);
  }

  /* cleanup when the page is really unloaded (kept for back/forward cache) */
  addEventListener('pagehide', e => {
    if (e.persisted) return;
    if (observer) observer.disconnect();
    if (ro) ro.disconnect();
    removeEventListener('resize', refit);
    if (frame) cancelAnimationFrame(frame);
    annotation.remove();
    delete word.dataset.annotated;
  });
})();

/* ---- 4. circles + underline in the body copy, synced to the reveal ----
   each .belief-mark in #belief-copy is annotated the moment its first word
   starts turning white (block 1 sets each word's opacity as you scroll).
   scrolling back up dims the words again, so the annotation hides and
   will draw again next time. sizes scale with the copy's font size. */
(() => {
  const copy = document.getElementById('belief-copy');
  if (!copy || !window.RoughNotation) return;

  const marks = [...copy.querySelectorAll('.belief-mark')]
    .filter(el => !el.dataset.annotated);          /* never annotate twice */
  if (!marks.length) return;

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /* values at the full-size 21px desktop copy; smaller copy scales down */
  const BASE_FONT = 21;
  const SHOW_AT   = 0.5;    /* first word's opacity (0.18 dim → 1 white) that triggers the draw */
  const HIDE_AT   = 0.3;    /* back below this (scrolling up) → hide; gap stops flicker */
  const STYLES = {
    circle:    { type: 'circle',    color: '#E62B15', strokeWidth: 1.5, padding: [7, 12, 7, 12], iterations: 1, animationDuration: 800 },
    underline: { type: 'underline', color: '#E62B15', strokeWidth: 1.5, padding: 3,              iterations: 1, animationDuration: 800, multiline: true },
  };

  const round2 = n => Math.round(n * 100) / 100;
  const scaleOf = el => parseFloat(getComputedStyle(el).fontSize) / BASE_FONT;

  const items = marks.map(el => {
    el.dataset.annotated = 'true';
    const base = STYLES[el.dataset.mark] || STYLES.underline;
    return {
      el,
      base,
      first: el.querySelector('.w'),               /* block 1 has already split the words */
      ann: RoughNotation.annotate(el, base),
      on: false,
      key: '',
    };
  });

  /* stroke + padding in proportion to the copy (setters redraw if showing) */
  const applySize = it => {
    const s = scaleOf(it.el);
    const pad = it.base.padding;
    it.ann.strokeWidth = round2(it.base.strokeWidth * s);
    it.ann.padding = Array.isArray(pad) ? pad.map(p => round2(p * s)) : round2(pad * s);
  };
  const layoutKey = el =>
    [getComputedStyle(el).fontSize, el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight].join('|');

  const show = (it, animate) => {
    it.on = true;
    applySize(it);
    it.ann.animate = animate;
    it.ann.show();
    it.key = layoutKey(it.el);
  };

  let fontsLoaded = false;
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();

  /* scroll: read each mark's first-word opacity (set by block 1 this frame) */
  const sync = () => {
    if (!fontsLoaded) return;
    for (const it of items) {
      const o = parseFloat(it.first && it.first.style.opacity) || 0;
      if (!it.on && o >= SHOW_AT) show(it, true);
      else if (it.on && o < HIDE_AT) { it.on = false; it.ann.hide(); }
    }
  };

  /* resize / reflow: refit on the next frame (library alone waits 400ms) */
  const refit = () => {
    for (const it of items) {
      if (!it.on) continue;
      const key = layoutKey(it.el);
      if (key === it.key) continue;
      it.key = key;
      const before = JSON.stringify([it.ann.strokeWidth, it.ann.padding]);
      applySize(it);
      if (JSON.stringify([it.ann.strokeWidth, it.ann.padding]) === before) it.ann.show();  /* moved only */
    }
  };

  let frame = 0;
  const tick = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => { frame = 0; sync(); refit(); });
  };

  let io = null, ro = null;

  if (reduceMotion.matches) {
    /* reduced motion: the copy is already fully white (see belief.css),
       so show every annotation at once, undrawn-in, when the copy is on screen */
    io = new IntersectionObserver(entries => {
      if (!entries.some(e => e.isIntersecting)) return;
      io.disconnect(); io = null;
      fontsReady.then(() => { fontsLoaded = true; items.forEach(it => show(it, false)); });
    });
    io.observe(copy);
  } else {
    fontsReady.then(() => { fontsLoaded = true; tick(); });
    addEventListener('scroll', tick, { passive: true });
  }

  addEventListener('resize', tick, { passive: true });
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(tick);
    items.forEach(it => ro.observe(it.el));
  }

  /* cleanup when the page is really unloaded (kept for back/forward cache) */
  addEventListener('pagehide', e => {
    if (e.persisted) return;
    if (io) io.disconnect();
    if (ro) ro.disconnect();
    removeEventListener('scroll', tick);
    removeEventListener('resize', tick);
    if (frame) cancelAnimationFrame(frame);
    items.forEach(it => { it.ann.remove(); delete it.el.dataset.annotated; });
  });
})();

/* ---- 5. light-mode flowing dot field ----
   a calm point-field in the top-left and bottom-right corners: an even grid
   of dots laid on a soft, curving surface. the surface is a smooth height
   field; it bends the grid (rows bunch up and spread out) and sets each dot's
   size and shade — raised areas get larger, darker dots, low areas smaller,
   lighter, more diffuse ones. every dot belongs to a fixed grid point; the
   surface slowly breathes and drifts, so the dots glide and swell smoothly.
   one canvas per corner, behind everything in the stage.
   field knobs are in FIELD below; colour, opacity, corner size, fade, speed
   and movement are CSS variables on .belief-dots in belief.css.
   reduced motion: one still frame. */
(() => {
  /* turned off for now — set to true to bring the dot mesh back */
  const ENABLED = false;
  if (!ENABLED) return;

  const section = document.getElementById('our-belief');
  const stage   = section && section.querySelector('.belief-stage');
  if (!stage) return;

  const FIELD = {
    corners: [                        /* asymmetrical: own seed, flow direction and scale */
      { name: 'tl', seed: 5,  flow: -35, scale: 1 },
      { name: 'br', seed: 19, flow: -60, scale: 1.2 },
    ],
    spacing: 11,                      /* px between grid points (before the surface bends them) */
    dotMax: 2.4,                      /* px radius of the largest dots */
    dotMin: .4,                       /* px radius of the smallest dots */
    shade: [.2, 1],                   /* dot colour strength: low areas → raised areas */
    bend: 30,                         /* px the surface pushes dots along the flow (keep < spacing × 2) */
    sway: 12,                         /* px of gentle sideways drift across the flow */
    waves: [                          /* the surface: a few long, soft undulations (wavelength px, weight) */
      { length: 380, weight: .6,  turn: 0 },
      { length: 560, weight: .28, turn: 38 },
      { length: 240, weight: .12, turn: -52 },
    ],
    breathe: .18,                     /* ± share the bending swells and settles */
    animate: false,                   /* true = the surface slowly breathes and drifts; false = still */
    cycle: [.8, 1.25],                /* × --bd-cycle (20s): each undulation's own pace */
  };

  const TAU = Math.PI * 2;
  const rand = seed => () => {               /* mulberry32: same field every load */
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const SHADES = 6;

  const root = document.createElement('div');
  root.className = 'belief-dots';
  root.setAttribute('aria-hidden', 'true');
  const corners = FIELD.corners.map(c => {
    const el = document.createElement('div');
    el.className = `belief-dots__corner belief-dots__corner--${c.name}`;
    const canvas = document.createElement('canvas');
    el.append(canvas);
    root.append(el);
    /* this corner's own undulations: direction, phase and pace, seeded */
    const rnd = rand(c.seed);
    const waves = FIELD.waves.map(w => {
      const a = (c.flow + 90 + w.turn + (rnd() - .5) * 20) * Math.PI / 180;
      return { kx: Math.cos(a) * TAU / (w.length * c.scale), ky: Math.sin(a) * TAU / (w.length * c.scale),
               weight: w.weight, ph: rnd() * TAU, pace: FIELD.cycle[0] + (FIELD.cycle[1] - FIELD.cycle[0]) * rnd(),
               dir: rnd() < .5 ? -1 : 1 };
    });
    const f = c.flow * Math.PI / 180;
    return { ...c, el, canvas, ctx: canvas.getContext('2d'), waves, fx: Math.cos(f), fy: Math.sin(f),
             breathPh: rnd() * TAU, grid: null, w: 0, h: 0, dpr: 1 };
  });
  stage.prepend(root);

  /* the fixed grid: evenly spaced points, with a margin so bent edges never show a gap */
  function layout(c) {
    const w = c.el.clientWidth, h = c.el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (!w || !h) return false;
    if (w === c.w && h === c.h && dpr === c.dpr && c.grid) return true;
    c.w = w; c.h = h; c.dpr = dpr;
    c.canvas.width = Math.round(w * dpr); c.canvas.height = Math.round(h * dpr);
    const g = FIELD.spacing, m = FIELD.bend + FIELD.sway + g, pts = [];
    for (let y = -m; y < h + m; y += g) for (let x = -m; x < w + m; x += g) pts.push(x, y);
    c.grid = Float32Array.from(pts);
    return true;
  }

  function draw(c, time, move) {
    const { ctx, grid, w, h, dpr, waves, fx, fy } = c;
    const bend = FIELD.bend * move * (1 + FIELD.breathe * Math.sin(TAU * time / 23 + c.breathPh));
    const sway = FIELD.sway * move;
    const t = waves.map(v => v.ph + v.dir * move * TAU * time / (20 * v.pace));
    const paths = Array.from({ length: SHADES }, () => new Path2D());
    const [s0, s1] = FIELD.shade, rA = FIELD.dotMin, rB = FIELD.dotMax;
    for (let i = 0; i < grid.length; i += 2) {
      const u = grid[i], v = grid[i + 1];
      /* surface height (−1 … 1) and a gentle cross-flow from the second undulation */
      let H = 0;
      for (let k = 0; k < waves.length; k++) H += waves[k].weight * Math.sin(u * waves[k].kx + v * waves[k].ky + t[k]);
      const cross = Math.cos(u * waves[1].ky - v * waves[1].kx + t[1] * .7);
      const x = u + fx * bend * H - fy * sway * cross;
      const y = v + fy * bend * H + fx * sway * cross;
      if (x < -3 || y < -3 || x > w + 3 || y > h + 3) continue;
      const lift = Math.min(1, Math.max(0, (H + 1) / 2));       /* 0 low … 1 raised */
      const e = lift * lift * (3 - 2 * lift);
      const r = rA + (rB - rA) * e;
      const k = Math.min(SHADES - 1, Math.floor(e * SHADES));
      paths[k].moveTo(x + r, y);
      paths[k].arc(x, y, r, 0, TAU);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paths.forEach((p, k) => { ctx.globalAlpha = s0 + (s1 - s0) * (k + 1) / SHADES; ctx.fill(p); });
    ctx.globalAlpha = 1;
  }

  /* timing: --bd-cycle sets the pace (20s = 1×), --bd-move the movement */
  const cssNum = (name, fallback) => {
    const v = getComputedStyle(root).getPropertyValue(name).trim(), n = parseFloat(v);
    return !isFinite(n) ? fallback : /ms$/.test(v) ? n / 1000 : n;
  };
  let raf = 0, time = 0, last = 0, inView = false;
  const running = () => FIELD.animate && inView && section.classList.contains('is-flipped') && !reduceMotion.matches;

  function paint() {
    const colour = getComputedStyle(root).color, pace = 20 / cssNum('--bd-cycle', 20), move = cssNum('--bd-move', 1);
    corners.forEach(c => { if (layout(c)) { c.ctx.fillStyle = colour; draw(c, time * pace, move); } });
  }
  function frame(now) {
    raf = 0;
    if (!running()) return;
    const dt = Math.min(100, now - last);
    if (dt >= 33) { last = now; time += dt / 1000; paint(); }   /* ~30 fps is plenty for a slow drift */
    raf = requestAnimationFrame(frame);
  }
  function update() {
    if (!inView) return;
    if (running()) { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    else paint();                                    /* still frame (reduced motion, or not flipped yet) */
  }

  const io = new IntersectionObserver(entries => { inView = entries.some(e => e.isIntersecting); update(); }, { rootMargin: '200px 0px' });
  io.observe(section);
  const mo = new MutationObserver(update);
  mo.observe(section, { attributes: true, attributeFilter: ['class'] });
  const ro = new ResizeObserver(() => { if (inView && !raf) paint(); });
  corners.forEach(c => ro.observe(c.el));

  addEventListener('pagehide', e => {
    if (e.persisted) return;
    io.disconnect(); mo.disconnect(); ro.disconnect();
    if (raf) cancelAnimationFrame(raf);
  });
})();

/* ---- 6. light-mode radial halftone cursor trail ----
   a round halftone spot follows the mouse in the light phase. its dots sit in
   staggered concentric rings around the (eased) cursor, so the silhouette is
   circular from every direction with no straight grid lines; the ring layout is
   fixed and glides rigidly with the cursor — dots never shuffle or regenerate.
   only their size (and a little strength) reacts to how close the cursor and
   its short, fading trail are. the head and every trail point add up into one
   continuous field, so the trail reads as a single halftone shape. it eases in after the cursor,
   fades out when the cursor leaves the section, and stops drawing once it has
   gone. mouse / trackpad only; off for touch-only devices and reduced motion.
   shape and motion knobs are in TRAIL below; colour and opacity are CSS
   variables on .belief-halftone in belief.css. */
(() => {
  /* turned off for now — set to true to bring the halftone cursor trail back */
  const ENABLED = false;
  if (!ENABLED) return;

  const section = document.getElementById('our-belief');
  const stage   = section && section.querySelector('.belief-stage');
  if (!stage) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;   /* touch-only devices */
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (reduceMotion.matches) return;

  const TRAIL = {
    radius: 96,           /* px reach of the halftone around the cursor (compact) */
    dotMin: .5,           /* px radius of the small, isolated dots at the rim */
    dotMax: 6.4,          /* px radius of the centre dot — a touch over spacing / 2, so the innermost dots just touch */
    spacing: 11,          /* px between rings, and between neighbouring dots along a ring */
    stagger: .5,          /* share of a step every other ring is turned, so dots sit between their neighbours */
    shade: [.6, 1],       /* dot strength: rim → centre (× --ht-opacity); the fade comes mostly from size */
    shadeCurve: .6,       /* < 1 keeps the core solid dark and lets only the rim go paler */
    falloff: 1.6,         /* radial falloff exponent on distance: 1 = linear, 2+ = steeper, tighter core */
    follow: .16,          /* cursor follow speed per frame (0–1): lower = lazier, more delay */
    length: 8,            /* trail points kept behind the cursor (longer = longer tail) */
    fade: 450,            /* ms for a trail point (and the whole effect, on leave) to fade away */
    taper: .6,            /* how much the trail narrows as it fades (0 = no taper) */
    trailStrength: .7,    /* trail points vs the head (1 = as strong as the cursor itself) */
  };

  const TAU = Math.PI * 2, SHADES = 10;

  /* the ring layout, built once: a centre dot, then rings every `spacing` px,
     each holding as many dots as fit at `spacing` apart. alternate rings are
     turned half a step and each ring twists slightly further, so neither rows
     nor spokes line up. reaches well past `radius` so the trail has room. */
  const RINGS = (() => {
    const g = TRAIL.spacing, pts = [0, 0];
    const count = Math.ceil(TRAIL.radius * 2.5 / g);
    for (let k = 1; k <= count; k++) {
      const r = k * g, n = Math.max(6, Math.round(TAU * r / g)), step = TAU / n;
      const turn = (k % 2) * TRAIL.stagger * step + k * .13;
      for (let i = 0; i < n; i++) pts.push(r * Math.cos(turn + i * step), r * Math.sin(turn + i * step));
    }
    return Float32Array.from(pts);
  })();
  const canvas = document.createElement('canvas');
  canvas.className = 'belief-halftone';
  canvas.setAttribute('aria-hidden', 'true');
  const dots = stage.querySelector('.belief-dots');
  if (dots) dots.after(canvas); else stage.prepend(canvas);         /* above the dot mesh, behind the copy */
  const ctx = canvas.getContext('2d');

  let w = 0, h = 0, dpr = 1;
  function size() {
    w = stage.clientWidth; h = stage.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    drawn = true;                                    /* resizing clears the canvas; repaint if live */
    if (!raf && (presence > 0 || trail.length)) raf = requestAnimationFrame(frame);
  }

  let mx = 0, my = 0, inside = false;                /* pointer, viewport coords */
  let hx = 0, hy = 0, hasHead = false;               /* eased head, stage coords */
  let presence = 0, raf = 0, last = 0, drawn = false;
  const trail = [];                                  /* { x, y, t } oldest first */

  const smooth = v => v * v * (3 - 2 * v);
  const active = () => inside && section.classList.contains('is-flipped') && !reduceMotion.matches;

  function frame(now) {
    raf = 0;
    const dt = Math.min(64, last ? now - last : 16.7);
    last = now;
    const r = stage.getBoundingClientRect();
    const tx = mx - r.left, ty = my - r.top;
    const on = active();

    /* ease the head towards the pointer; fade presence in / out */
    if (!hasHead) { hx = tx; hy = ty; hasHead = true; }
    const k = 1 - Math.pow(1 - TRAIL.follow, dt / 16.7);
    hx += (tx - hx) * k; hy += (ty - hy) * k;
    presence = on ? Math.min(1, presence + dt / (TRAIL.fade * .5))
                  : Math.max(0, presence - dt / TRAIL.fade);

    /* lay down trail points as the head travels; drop the expired ones */
    const tip = trail[trail.length - 1];
    if (presence > 0 && (!tip || Math.hypot(hx - tip.x, hy - tip.y) > TRAIL.spacing * .5)) trail.push({ x: hx, y: hy, t: now });
    while (trail.length > TRAIL.length || (trail.length && now - trail[0].t > TRAIL.fade)) trail.shift();

    /* sources: the head plus each trail point, each with its own life and reach */
    const src = [];
    if (presence > 0) src.push({ x: hx, y: hy, life: smooth(presence), rad: TRAIL.radius });
    for (const p of trail) {
      const life = smooth(Math.max(0, 1 - (now - p.t) / TRAIL.fade));
      if (life <= 0) continue;
      src.push({ x: p.x, y: p.y, life: life * TRAIL.trailStrength, rad: TRAIL.radius * (1 - TRAIL.taper * (1 - life)) });
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (drawn) { ctx.clearRect(0, 0, w, h); drawn = false; }
    if (src.length) {
      /* the ring layout rides on the head, snapped to device pixels so it stays crisp */
      const ox = Math.round(hx * dpr) / dpr, oy = Math.round(hy * dpr) / dpr;
      let reach = 0;                                    /* only visit rings some source can reach */
      for (const s of src) reach = Math.max(reach, Math.hypot(s.x - ox, s.y - oy) + s.rad);
      const reach2 = reach * reach;
      const rMax = TRAIL.dotMax, rMin = TRAIL.dotMin;
      const [s0, s1] = TRAIL.shade;
      const paths = Array.from({ length: SHADES }, () => new Path2D());
      for (let i = 0; i < RINGS.length; i += 2) {
        const dx0 = RINGS[i], dy0 = RINGS[i + 1];
        if (dx0 * dx0 + dy0 * dy0 > reach2) break;      /* rings are stored inside-out */
        const x = ox + dx0, y = oy + dy0;
        if (x < -rMax || y < -rMax || x > w + rMax || y > h + rMax) continue;
        /* blend every source into one field: 1 − Π(1 − vᵢ) — overlaps merge, never exceed 1 */
        let keep = 1;
        for (const s of src) {
          const dx = x - s.x, dy = y - s.y, d2 = dx * dx + dy * dy;
          if (d2 >= s.rad * s.rad) continue;
          const f = 1 - Math.sqrt(d2) / s.rad;             /* 1 at the source → 0 at its reach */
          keep *= 1 - s.life * Math.pow(f, TRAIL.falloff);
        }
        const v = 1 - keep;
        if (v < .015) continue;
        const rad = rMin + (rMax - rMin) * v;
        const b = Math.min(SHADES - 1, Math.floor(v * SHADES));
        paths[b].moveTo(x + rad, y);
        paths[b].arc(x, y, rad, 0, TAU);
      }
      paths.forEach((p, b) => { ctx.globalAlpha = s0 + (s1 - s0) * Math.pow((b + 1) / SHADES, TRAIL.shadeCurve); ctx.fill(p); });
      ctx.globalAlpha = 1;
      drawn = true;
    }

    /* keep going only while something is visible or still fading */
    if (presence > 0 || trail.length) raf = requestAnimationFrame(frame);
    else { last = 0; hasHead = false; }
  }

  function wake() {
    if (!raf) { ctx.fillStyle = getComputedStyle(canvas).color; raf = requestAnimationFrame(frame); }
  }

  section.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    mx = e.clientX; my = e.clientY; inside = true;
    if (active()) wake();
  }, { passive: true });
  section.addEventListener('pointerleave', () => { inside = false; });
  /* flipping to dark (scrolling back up) fades it out; flipping to light under a resting cursor fades it in */
  const mo = new MutationObserver(() => { if (active()) wake(); });
  mo.observe(section, { attributes: true, attributeFilter: ['class'] });

  const ro = new ResizeObserver(size);
  ro.observe(stage);
  size();

  addEventListener('pagehide', e => {
    if (e.persisted) return;
    ro.disconnect(); mo.disconnect();
    if (raf) cancelAnimationFrame(raf);
  });
})();
