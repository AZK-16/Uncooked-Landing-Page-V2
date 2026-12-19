/* ============================================================
   our belief — copied from wireframes.html.
   1. scroll drives a left-to-right darkening of the copy, then flips to light
   2. grey logo circles trail the cursor in the light phase
   3. rough-notation circle (or underline) on "cooked" in the dark title
   4. rough-notation circles / underline in the body copy, synced to the reveal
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
  const BASE_PADDING = TYPE === 'circle' ? [-9, 8, 0, 16] : 6;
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
