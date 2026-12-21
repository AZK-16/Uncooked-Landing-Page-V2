/* ============================================================
   our belief — copied from wireframes.html.
   1. scroll drives a left-to-right darkening of the copy, then flips to light
   2. grey logo circles trail the cursor in the light phase
   3. rough-notation circle (or underline) on "cooked" in the dark title
   4. rough-notation circles / underline in the body copy, synced to the reveal
   5. light-mode halftone waves in two corners (gently drifting)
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

  const DIM     = 0.18;   /* starting opacity */
  const FEATHER = 12;     /* words in the soft edge of the wipe */

  const stuckTop = () => parseFloat(getComputedStyle(stage).top) || 0;
  const travel   = () => Math.max(section.offsetHeight - stage.offsetHeight, 1);

  /* the reveal finishes part-way down the section; the rest is the flip */
  const REVEAL_END = 0.70;
  const FLIP_AT    = 0.76;
  const FLIP_BACK  = 0.72;   /* hysteresis, so the cross-fade can't flicker */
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
  addEventListener('resize', onScroll);
  update();
})();

/* ---- 2. cursor trail (light phase, mouse only) ---- */
(() => {
  /* hidden for now — set to true to bring the trail (and its hint) back */
  const ENABLED = false;
  if (!ENABLED) return;

  const section = document.getElementById('our-belief');
  if (!section) return;
  const stage = section.querySelector('.belief-stage');
  if (!stage) return;

  const layer = document.createElement('div');
  layer.className = 'belief-trail';
  layer.setAttribute('aria-hidden', 'true');
  stage.prepend(layer);

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  /* paths are relative to index.html */
  const LOGOS = [
    'assets/logos/logo-01.png', 'assets/logos/logo-02.png', 'assets/logos/logo-03.png',
    'assets/logos/logo-04.png', 'assets/logos/logo-05.png', 'assets/logos/logo-06.png',
    'assets/logos/logo-07.png'
  ];
  LOGOS.forEach(src => { const i = new Image(); i.src = src; });   /* warm the cache */

  const MIN_DIST = 76;          /* px of travel between dots */
  let lx = null, ly = null, next = 0;

  function spawn(x, y) {
    const d = document.createElement('span');
    const size = 62 + Math.random() * 30;
    const src  = LOGOS[next++ % LOGOS.length];
    d.className = 'trail-dot';
    d.style.cssText =
      `left:${x}px; top:${y}px; width:${size}px; height:${size}px; background-image:url("${src}")`;
    d.addEventListener('animationend', () => d.remove());
    layer.appendChild(d);
    lx = x; ly = y;
  }

  section.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!section.classList.contains('is-flipped')) { lx = ly = null; return; }

    const r = stage.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (y < 0 || y > r.height) return;              /* outside the pinned stage */
    if (lx !== null && Math.hypot(x - lx, y - ly) < MIN_DIST) return;
    spawn(x, y);
  }, { passive: true });

  /* back to dark: the next light phase starts a fresh trail */
  new MutationObserver(() => {
    if (!section.classList.contains('is-flipped')) lx = ly = null;
  }).observe(section, { attributes: true, attributeFilter: ['class'] });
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

/* ---- 5. light-mode halftone waves ----
   broad, gently sweeping wave surfaces in the top-left and bottom-right corners,
   printed as ONE fixed halftone grid per corner: the surfaces are added into a
   single density field first, then each dot's radius follows that density —
   big dots where surfaces are dense, smaller and smaller dots as they dissolve.
   dots never grow past their cell, so there is always a gap between them.
   the grid never moves; the surfaces drift slowly, so the dots swell and shrink.
   drawn on one canvas per corner, behind everything in the stage.
   shape knobs are in WAVES below; colour, opacity, corner size, fade, speed and
   movement are CSS variables on .belief-waves in belief.css.
   reduced motion: one still frame. */
(() => {
  const section = document.getElementById('our-belief');
  const stage   = section && section.querySelector('.belief-stage');
  if (!stage) return;

  const WAVES = {
    corners: [                          /* asymmetrical on purpose: own seed, surfaces, tilt, height */
      /* tilt: degrees, negative = rising to the right (left edge → top edge, bottom edge → right edge).
         centre: where the surfaces cross the corner, 0 = the section's corner … 1 = the far inner corner */
      /* outer: which side of each ribbon carries the big dark dots — the side facing the corner */
      { name: 'tl', seed: 7,  layers: 4, tilt: -40, centre: .4, outer: 1 },
      { name: 'br', seed: 31, layers: 3, tilt: -37, centre: .6, outer: -1 },
    ],
    spacing: 7,                         /* px between dots — one even grid per corner */
    dotMax: .4,                         /* biggest dot radius, × spacing (keep under .5 so dots never touch) */
    dotMin: .35,                        /* px — smaller dots are left out */
    contrast: 1.2,                      /* >1 = dense areas stand out more from the dissolving ones */
    width: [34, 78],                    /* px half-thickness of a wave surface (min, max) */
    amplitude: [30, 72],                /* px a ribbon swings from side to side (min, max) */
    wavelength: [360, 720],             /* px between its turns (min, max) */
    twist: [.65, 1.3],                  /* how often a ribbon turns edge-on (narrows) — × its wavelength */
    twistDepth: .7,                     /* 0 = flat band, 1 = narrows to almost nothing where it turns */
    sparse: .55,                        /* below this density dots also thin out (structured, not random) */
    tiltSpread: 11,                     /* ± degrees between surfaces, so they cross instead of running parallel */
    curvature: 70,                      /* ± px a surface bows over the corner */
    saturate: 1.05,                     /* combined density at which dots reach full size */
    shade: [.55, 1],                    /* dot colour strength: a lone surface → where several overlap */
    shadeAt: 1.5,                       /* combined density that gets the darkest colour */
    overlap: .55,                       /* 0 = surfaces spread out, 1 = stacked on each other */
    strength: [.7, 1],                 /* how dense each surface is at its core */
    motion: {                           /* per surface; each picks its own value in the range */
      drift: [6, 16],                   /* px the surface rises and falls */
      cycle: [.75, 1.25],               /* × --bw-cycle (20s) → about 15–25s per cycle */
    },
  };

  const TAU = Math.PI * 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);   /* ordered thinning */
  const rand = seed => () => {               /* mulberry32: same waves every load */
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const lerp = (a, b, t) => a + (b - a) * t;
  const pick = (rnd, [a, b]) => lerp(a, b, rnd());
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const root = document.createElement('div');
  root.className = 'belief-waves';
  root.setAttribute('aria-hidden', 'true');
  const corners = WAVES.corners.map(c => {
    const el = document.createElement('div');
    el.className = `belief-waves__corner belief-waves__corner--${c.name}`;
    const canvas = document.createElement('canvas');
    el.append(canvas);
    root.append(el);
    return { ...c, el, canvas, ctx: canvas.getContext('2d'), surfaces: [], dots: null, w: 0, h: 0, dpr: 1 };
  });
  stage.prepend(root);

  /* seeded surfaces for a corner (same every load, whatever the size) */
  function surfaces(c) {
    const rnd = rand(c.seed), n = c.layers, list = [];
    for (let i = 0; i < n; i++) {
      const spreadAt = (i - (n - 1) / 2) / Math.max(1, n - 1);              /* −.5 … .5 */
      list.push({
        at: c.centre + spreadAt * (1 - WAVES.overlap) * .9 + (rnd() - .5) * .08,   /* share of the corner, across the waves */
        bend: (rnd() * 2 - 1) * WAVES.curvature,
        tilt: (c.tilt + (rnd() * 2 - 1) * WAVES.tiltSpread) * Math.PI / 180,
        amp: pick(rnd, WAVES.amplitude), lam: pick(rnd, WAVES.wavelength),
        wid: pick(rnd, WAVES.width), str: pick(rnd, WAVES.strength),
        side: c.outer,                                                      /* which edge is dense */
        tw: pick(rnd, WAVES.twist),
        ph: [rnd() * TAU, rnd() * TAU, rnd() * TAU, rnd() * TAU],
        drift: pick(rnd, WAVES.motion.drift), k: pick(rnd, WAVES.motion.cycle), k2: pick(rnd, WAVES.motion.cycle),
      });
    }
    return list;
  }

  function layout(c) {
    const w = c.el.clientWidth, h = c.el.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (!w || !h) return false;
    if (w === c.w && h === c.h && dpr === c.dpr && c.dots) return true;
    c.w = w; c.h = h; c.dpr = dpr;
    c.canvas.width = Math.round(w * dpr); c.canvas.height = Math.round(h * dpr);
    if (!c.surfaces.length) c.surfaces = surfaces(c);
    /* the fixed grid: evenly spaced, alternate rows offset by half a cell */
    const g = WAVES.spacing, rowH = g * Math.sqrt(3) / 2, pts = [];
    for (let row = 0, y = g / 2; y < h + g; row++, y += rowH) {
      for (let col = 0, x = (row & 1 ? g : g / 2); x < w + g; col++, x += g) pts.push(x, y, BAYER[(row & 3) * 4 + (col & 3)]);
    }
    c.dots = Float32Array.from(pts);
    return true;
  }

  /* density at a point: every surface's profile ADDED together, so where surfaces
     overlap it is denser — the dot grows (up to its cap, so gaps stay) and darkens */
  const SHADES = 6;
  function draw(c, time, move) {
    const { ctx, dots, w, h, dpr } = c;
    const rMax = WAVES.dotMax * WAVES.spacing, rMin = WAVES.dotMin, gam = WAVES.contrast;
    const span = Math.hypot(w, h);
    const S = c.surfaces.map(s => {
      const ca = Math.cos(s.tilt), sa = Math.sin(s.tilt);
      const across = Math.abs(w * sa) + h * ca;                     /* corner's extent across the waves */
      const origin = sa < 0 ? 0 : -w * sa;                          /* v at the section's corner side */
      return {
        ...s, ca, sa,
        base: origin + s.at * across + move * s.drift * Math.sin(TAU * time / (20 * s.k2) + s.ph[2]),
        ph0: s.ph[0] + move * TAU * time / (20 * s.k),
      };
    });
    const paths = Array.from({ length: SHADES }, () => new Path2D());
    for (let i = 0; i < dots.length; i += 3) {
      const x = dots[i], y = dots[i + 1];
      let D = 0;
      for (const s of S) {
        const u = x * s.ca + y * s.sa;                        /* along the surface */
        const v = -x * s.sa + y * s.ca;                       /* across it */
        /* a curling path: two swings, the second sliding against the first as it drifts */
        const mid = s.base + s.amp * (Math.sin(TAU * u / s.lam + s.ph0) * .65 + Math.sin(TAU * u / (s.lam * .53) + s.ph[1] + s.ph0 * .6) * .35)
                    + s.bend * (u / span) ** 2;
        /* the twist: the ribbon narrows where it turns edge-on, then opens out again */
        const turn = Math.abs(Math.cos(TAU * u / (s.lam * s.tw) + s.ph[3] + s.ph0 * .5));
        const half = s.wid * (1 - WAVES.twistDepth + WAVES.twistDepth * turn);
        const d = (v - mid) / half * s.side;
        /* dense along one edge, a long soft dissolve on the other */
        /* big dark dots hard against the outer edge, thinning out inwards; a turned (narrow) stretch is lighter */
        D += s.str * (.55 + .45 * turn) * (d < 0 ? Math.exp(-((d / .32) ** 2)) : Math.exp(-((d / 1.15) ** 1.6)));
      }
      if (D < WAVES.sparse && dots[i + 2] >= Math.pow(D / WAVES.sparse, 1.3)) continue;   /* wider spacing where it's light */
      const r = rMax * Math.pow(Math.min(1, D / WAVES.saturate), gam);
      if (r < rMin) continue;
      const k = Math.min(SHADES - 1, Math.floor(Math.min(1, D / WAVES.shadeAt) * SHADES));
      paths[k].moveTo(x + r, y);
      paths[k].arc(x, y, r, 0, TAU);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    paths.forEach((p, k) => {
      ctx.globalAlpha = WAVES.shade[0] + (WAVES.shade[1] - WAVES.shade[0]) * (k + 1) / SHADES;
      ctx.fill(p);
    });
    ctx.globalAlpha = 1;
  }

  /* timing: --bw-cycle sets the pace (20s = 1×), --bw-move the movement */
  const cssNum = (name, fallback) => {
    const v = getComputedStyle(root).getPropertyValue(name).trim(), n = parseFloat(v);
    return !isFinite(n) ? fallback : /ms$/.test(v) ? n / 1000 : n;
  };
  let raf = 0, time = 0, last = 0, inView = false;
  const running = () => inView && section.classList.contains('is-flipped') && !reduceMotion.matches;

  function paint() {
    const colour = getComputedStyle(root).color, pace = 20 / cssNum('--bw-cycle', 20), move = cssNum('--bw-move', 1);
    corners.forEach(c => { if (layout(c)) { c.ctx.fillStyle = colour; draw(c, time * pace, move); } });
  }
  function frame(now) {
    raf = 0;
    if (!running()) return;
    const dt = Math.min(100, now - last);
    if (dt >= 33) {                                  /* ~30 fps is plenty for a slow drift */
      last = now; time += dt / 1000;
      paint();
    }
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
