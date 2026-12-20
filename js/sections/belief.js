/* ============================================================
   our belief — copied from wireframes.html.
   1. scroll drives a left-to-right darkening of the copy, then flips to light
   2. grey logo circles trail the cursor in the light phase
   3. rough-notation circle (or underline) on "cooked" in the dark title
   4. rough-notation circles / underline in the body copy, synced to the reveal
   5. light-mode geometric background pattern (draws in once, corners inwards)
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

/* ---- 5. light-mode geometric background ----
   a seeded hex / isometric-cube line pattern with small nodes, concentrated
   in the corners and fading towards the centre (it is kept off the copy).
   built as one decorative SVG in .belief-pattern, behind everything in the
   stage. the lines draw in once — outer corners first, growing inwards —
   the first time the section is on screen in its light phase, then stay.
   reduced motion: the finished pattern, no drawing.
   every knob is in PATTERN below; colour and draw time are in belief.css. */
(() => {
  const section = document.getElementById('our-belief');
  const stage   = section && section.querySelector('.belief-stage');
  if (!stage) return;

  const PATTERN = {
    seed: 11,                        /* change for a different (but stable) layout */
    hexRadius: { min: 30, max: 62, vw: 4.3 },  /* px; scales with viewport width between min and max */
    /* where the pattern gathers. x/y = corner of the stage (0–1),
       radius = reach as a fraction of the stage diagonal, strength = 0–1 */
    anchors: [
      { x: 0, y: 0, radius: .44, strength: 1 },     /* top-left */
      { x: 1, y: 1, radius: .44, strength: 1 },     /* bottom-right */
      { x: 1, y: 0, radius: .24, strength: .55 },   /* top-right, lighter */
      { x: 0, y: 1, radius: .33, strength: .75 },   /* bottom-left, a little lighter */
    ],
    density: .95,                    /* 0–1 chance a hexagon is drawn where the pattern is strongest */
    ghostDensity: .5,                /* second, offset grid of fainter hexagons */
    ghostOpacity: .45,               /* …and how faint, relative to the main grid */
    cubeChance: .4,                  /* share of hexagons drawn as isometric cubes */
    nodeChance: .4,                  /* share of corners that get a dot */
    nodeRadius: [1.4, 3.8],          /* px */
    strokeWidth: 1,                  /* px */
    opacity: [.2, .9],               /* faintest → strongest line/dot opacity */
    /* content the pattern stays off (each kept clear on its own) */
    keepClearOf: '.belief-phase.is-light .belief-left h2, .belief-phase.is-light .belief-right, .belief-hint',
    keepClear: 28,                   /* px of empty space kept around each of those */
    keepClearFade: 110,              /* px over which the pattern fades in beyond that */
    softenNear: 300,                 /* px beyond that where shapes are still drawn lighter… */
    softenTo: .35,                   /* …starting at this fraction of their opacity next to the copy */
    stagger: 1900,                   /* ms from the first (outermost) line to the last (innermost) */
    jitter: 260,                     /* ms of randomness on each line's start, so it grows organically */
    nodeAfter: .65,                  /* a dot pops in this far (0–1) into its first line's draw */
  };

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  const layer = document.createElement('div');
  layer.className = 'belief-pattern';
  layer.setAttribute('aria-hidden', 'true');
  stage.prepend(layer);

  const rand = seed => () => {               /* mulberry32: same layout every load */
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  const smooth = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const r1 = n => Math.round(n * 10) / 10;

  /* the light phase's content blocks, relative to the stage (hidden ones skipped).
     measures what each block actually shows (its text, button…), not its box,
     so a full-width line like the hint only clears the words themselves */
  function contentBoxes() {
    const s = stage.getBoundingClientRect();
    const range = document.createRange();
    return [...stage.querySelectorAll(PATTERN.keepClearOf)]
      .map(el => { range.selectNodeContents(el); return range.getBoundingClientRect(); })
      .filter(e => e.width && e.height)
      .map(e => ({ l: e.left - s.left, t: e.top - s.top, r: e.right - s.left, b: e.bottom - s.top }));
  }

  function build(w, h) {
    const rnd  = rand(PATTERN.seed);
    const diag = Math.hypot(w, h);
    const boxes = contentBoxes();
    const R    = Math.min(Math.max(w * PATTERN.hexRadius.vw / 100, PATTERN.hexRadius.min), PATTERN.hexRadius.max);
    const hexW = Math.sqrt(3) * R, rowH = 1.5 * R;

    /* 0–1: how much pattern belongs at this point */
    const weight = (x, y) => {
      let c = 0;
      for (const a of PATTERN.anchors) {
        const d = Math.hypot(x - a.x * w, y - a.y * h);
        c = Math.max(c, a.strength * (1 - smooth(0, a.radius * diag, d)));
      }
      for (const box of boxes) {
        const dx = Math.max(box.l - x, 0, x - box.r), dy = Math.max(box.t - y, 0, y - box.b);
        c *= smooth(PATTERN.keepClear, PATTERN.keepClear + PATTERN.keepClearFade, Math.hypot(dx, dy));
      }
      return c;
    };

    /* px from a point to the nearest content block */
    const boxDist = (x, y) => {
      let d = Infinity;
      for (const box of boxes) {
        d = Math.min(d, Math.hypot(Math.max(box.l - x, 0, x - box.r), Math.max(box.t - y, 0, y - box.b)));
      }
      return d;
    };
    /* 0–1 opacity multiplier: shapes close to the copy recede (but are still drawn) */
    const soften = (x, y) =>
      lerp(PATTERN.softenTo, 1, smooth(PATTERN.keepClear, PATTERN.keepClear + PATTERN.softenNear, boxDist(x, y)));
    /* a line never enters the clear space, even if its hexagon's centre is outside it */
    const tooClose = (ax, ay, bx, by) => {
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        if (boxDist(ax + (bx - ax) * t, ay + (by - ay) * t) < PATTERN.keepClear) return true;
      }
      return false;
    };

    const edges = new Map();     /* shared edges drawn once */
    const nodes = new Map();
    const key = (x, y) => `${Math.round(x)},${Math.round(y)}`;
    const addEdge = (ax, ay, bx, by, op) => {
      if (tooClose(ax, ay, bx, by)) return;
      const k = [key(ax, ay), key(bx, by)].sort().join('|');
      const e = edges.get(k);
      if (e) { e.op = Math.max(e.op, op); return; }
      /* draw from the end nearer the corner, so lines grow inwards */
      if (weight(bx, by) > weight(ax, ay)) [ax, ay, bx, by] = [bx, by, ax, ay];
      edges.set(k, { ax, ay, bx, by, op });
    };

    const verts = (cx, cy) => Array.from({ length: 6 }, (_, i) => {
      const ang = (Math.PI / 180) * (60 * i - 90);     /* pointy-top */
      return [cx + R * Math.cos(ang), cy + R * Math.sin(ang)];
    });

    const grid = (ox, oy, chance, opScale, withExtras) => {
      for (let row = -1; row * rowH < h + R; row++) {
        for (let col = -1; col * hexW < w + hexW; col++) {
          const cx = col * hexW + (row & 1 ? hexW / 2 : 0) + ox;
          const cy = row * rowH + oy;
          const wt = weight(cx, cy);
          if (wt < .04 || rnd() > chance * wt) continue;
          const op = lerp(PATTERN.opacity[0], PATTERN.opacity[1], wt) * (.65 + .35 * rnd()) * opScale * soften(cx, cy);
          const v = verts(cx, cy);
          for (let i = 0; i < 6; i++) addEdge(v[i][0], v[i][1], v[(i + 1) % 6][0], v[(i + 1) % 6][1], op);
          if (!withExtras) continue;
          if (rnd() < PATTERN.cubeChance) {                       /* isometric cube: Y or inverted Y */
            const spokes = rnd() < .5 ? [1, 3, 5] : [0, 2, 4];
            spokes.forEach(i => addEdge(cx, cy, v[i][0], v[i][1], op * .9));
          }
          v.forEach(([x, y]) => {
            const k = key(x, y);
            if (!nodes.has(k) && rnd() < PATTERN.nodeChance * (.5 + wt)) {
              nodes.set(k, { x, y, r: lerp(PATTERN.nodeRadius[0], PATTERN.nodeRadius[1], rnd() * rnd() * 1.4), op: Math.min(1, op * 1.15) });
            }
          });
        }
      }
    };
    grid(0, 0, PATTERN.density, 1, true);
    grid(hexW / 2, R / 2, PATTERN.ghostDensity, PATTERN.ghostOpacity, false);

    /* stagger: outer (strong) lines first, inner (faint) last */
    const dur = parseFloat(getComputedStyle(layer).getPropertyValue('--bp-dur')) || 900;
    const firstAt = new Map();   /* vertex → earliest delay of a line touching it */
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${r1(w)} ${r1(h)}`);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const gLines = document.createElementNS(SVG_NS, 'g');
    const gNodes = document.createElementNS(SVG_NS, 'g');
    gLines.setAttribute('stroke-width', PATTERN.strokeWidth);

    for (const e of edges.values()) {
      const wm = weight((e.ax + e.bx) / 2, (e.ay + e.by) / 2);
      const d  = Math.round((1 - Math.min(wm, 1)) * PATTERN.stagger + rnd() * PATTERN.jitter);
      const p = document.createElementNS(SVG_NS, 'path');
      p.setAttribute('d', `M${r1(e.ax)} ${r1(e.ay)}L${r1(e.bx)} ${r1(e.by)}`);
      p.setAttribute('pathLength', '1');
      p.setAttribute('stroke-opacity', e.op.toFixed(3));
      p.style.setProperty('--d', d + 'ms');
      gLines.appendChild(p);
      [key(e.ax, e.ay), key(e.bx, e.by)].forEach(k => firstAt.set(k, Math.min(firstAt.get(k) ?? Infinity, d)));
    }
    for (const [k, n] of nodes) {
      if (!firstAt.has(k)) continue;
      const c = document.createElementNS(SVG_NS, 'circle');
      c.setAttribute('cx', r1(n.x)); c.setAttribute('cy', r1(n.y)); c.setAttribute('r', r1(n.r));
      c.setAttribute('fill-opacity', n.op.toFixed(3));
      c.style.setProperty('--d', Math.round(firstAt.get(k) + dur * PATTERN.nodeAfter) + 'ms');
      gNodes.appendChild(c);
    }
    svg.append(gLines, gNodes);
    layer.replaceChildren(svg);
    return PATTERN.stagger + PATTERN.jitter + dur * (1 + PATTERN.nodeAfter) + 500;   /* total draw time */
  }

  /* state: hidden → drawing (once) → drawn */
  let state = 'hidden', inView = false, size = '', doneTimer = 0;

  const render = () => {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return 0;
    size = `${w}x${h}`;
    return build(w, h);
  };

  const draw = () => {
    if (state !== 'hidden' || !inView || !section.classList.contains('is-flipped')) return;
    const total = render();
    if (reduceMotion.matches) { state = 'drawn'; layer.classList.add('is-drawn'); return; }
    state = 'drawing';
    void layer.offsetWidth;                 /* start from the hidden state */
    layer.classList.add('is-drawing');
    doneTimer = setTimeout(() => {          /* hand over to the static finished state */
      state = 'drawn';
      layer.classList.replace('is-drawing', 'is-drawn');
    }, total);
  };

  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();

  /* trigger: section on screen (IntersectionObserver) and in its light phase */
  const io = new IntersectionObserver(entries => {
    inView = entries.some(e => e.isIntersecting);
    fontsReady.then(draw);
  });
  io.observe(section);
  const mo = new MutationObserver(() => fontsReady.then(draw));
  mo.observe(section, { attributes: true, attributeFilter: ['class'] });

  /* responsive: rebuild for the new size; once started, show it finished */
  let resizeTimer = 0;
  const ro = new ResizeObserver(() => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (state === 'hidden' || `${stage.clientWidth}x${stage.clientHeight}` === size) return;
      clearTimeout(doneTimer);
      render();
      state = 'drawn';
      layer.classList.remove('is-drawing');
      layer.classList.add('is-drawn');
    }, 150);
  });
  ro.observe(stage);

  addEventListener('pagehide', e => {
    if (e.persisted) return;
    io.disconnect(); mo.disconnect(); ro.disconnect();
    clearTimeout(doneTimer); clearTimeout(resizeTimer);
  });
})();
