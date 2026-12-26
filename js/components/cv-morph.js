/* ============================================================
   cv → passport — step 01 of how it works: the cv card turns into the
   open passport. styles, sequence and timings: css/components/cv-morph.css

   driven by the how it works controller (js/sections/how-it-works.js):
     hiw:mount  → copy the passport in from step 02's template (one source
                  of markup) and show the cv
     hiw:play   → start again from the cv; once it's on screen, hold, then
                  turn it into the passport, which then stays
     hiw:pause  → stop. once step 01 has faded out, go back to the cv, so
                  the sequence replays the next time step 01 comes round
   it only runs while the cv is actually on screen (step 01 is the active
   step even while the section is still below the fold).

   going on to step 02 with the passport complete (side by side), the two
   passports are identical, so step 01 hands over in a single frame (no
   cross-fade), with step 02's border set to where step 01's had got to.

   reduced motion: the finished passport, straight away.
   must load before js/sections/how-it-works.js (after passport.js).
   ============================================================ */

(() => {
  const VISIBLE_AT = .35;   // share of the cv's box on screen before it starts
  const LEAVE_MS   = 500;   // a little longer than the panel's cross-fade (--swap-dur in how-it-works.css)
  const SIZE_VARS  = ['--pp-w', '--pp-h', '--pp-dx', '--pp-dy'];

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const all = new Map();    // root element → its state

  const ms = (el, name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
  const borderOf = el => el && el.getAnimations().find(a => a.animationName === 'msg-border');
  const frames = (n, fn) => requestAnimationFrame(() => (n > 1 ? frames(n - 1, fn) : fn()));
  const pages = passport => [...passport.querySelectorAll('.passport__page')];

  /* where the full picture sits when it covers a box (object-fit: cover, centred) */
  function cover(w, h, ratio) {
    const pw = Math.max(w, h * ratio), ph = pw / ratio;
    return { left: (w - pw) / 2, top: (h - ph) / 2, width: pw, height: ph };
  }

  /* ---- states ---- */
  function clear(s) {
    s.timers.forEach(clearTimeout);
    s.timers = [];
    s.flights.forEach(a => a.cancel());
    s.flights = [];
  }

  function setRoot(s, state) {
    s.root.classList.toggle('is-cv', state === 'cv');
    s.root.classList.toggle('is-morphing', state === 'morphing');
    s.root.classList.toggle('is-done', state === 'done');
  }

  /* the cv, with the passport hidden in its merged shape */
  function toCv(s) {
    clear(s);
    s.phase = 'idle';
    s.passport.classList.remove('is-morphing');
    s.passport.classList.add('is-merged');
    setRoot(s, 'cv');
  }

  /* the finished passport */
  function toDone(s) {
    clear(s);
    s.phase = 'done';
    s.passport.classList.remove('is-morphing', 'is-merged');
    SIZE_VARS.forEach(v => s.passport.style.removeProperty(v));
    setRoot(s, 'done');
  }

  /* start (or keep waiting) — only while step 01 is playing and the cv is on screen */
  function update(s) {
    if (reduce.matches) { if (s.phase !== 'done') toDone(s); return; }
    if (s.running && s.visible) {
      if (s.phase === 'idle') {
        s.phase = 'hold';
        s.timers.push(setTimeout(() => morph(s), ms(s.root, '--cvm-hold')));
      }
    } else if (s.phase === 'hold' || s.phase === 'morph') {
      toCv(s);   // interrupted: start again from the cv next time
    }
  }

  /* ---- the transformation ---- */
  function morph(s) {
    const { root, passport, cv, cvPhoto, fly, flyImg } = s;
    s.phase = 'morph';

    /* 1. where everything ends up: the passport's open layout, measured without animating */
    passport.classList.add('is-measuring');
    passport.classList.remove('is-merged');
    SIZE_VARS.forEach(v => passport.style.removeProperty(v));
    const target = passport.querySelector('.passport__photo');
    const to = target.getBoundingClientRect();
    const toRadius = getComputedStyle(target).borderTopLeftRadius;

    /* 2. back to the merged shape, at exactly the cv card's size and place */
    passport.classList.add('is-merged');
    const p = passport.getBoundingClientRect(), c = cv.getBoundingClientRect();
    passport.style.setProperty('--pp-w',  `${c.width}px`);
    passport.style.setProperty('--pp-h',  `${c.height}px`);
    passport.style.setProperty('--pp-dx', `${c.left + c.width / 2 - (p.left + p.width / 2)}px`);
    passport.style.setProperty('--pp-dy', `${c.top + c.height / 2 - (p.top + p.height / 2)}px`);
    void passport.offsetWidth;                     // settle that before anything animates
    passport.classList.remove('is-measuring');

    /* 3. the border carries on from the cv's */
    const from = borderOf(cv);
    if (from) pages(passport).forEach(pg => { const a = borderOf(pg); if (a) a.currentTime = from.currentTime; });

    /* 4. swap the cv's surface for the identical outline, then open the outline out */
    const r = root.getBoundingClientRect();
    const f = cvPhoto.getBoundingClientRect();
    setRoot(s, 'morphing');
    passport.classList.add('is-morphing');
    passport.classList.remove('is-merged');
    SIZE_VARS.forEach(v => passport.style.removeProperty(v));

    /* 5. the photo: from the zoomed circle to the passport's rounded frame */
    const ratio = flyImg.naturalWidth / flyImg.naturalHeight || 1.5;
    const zoom = ms(cv, '--cv-photo-zoom') || 1;
    const [fx, fy] = (getComputedStyle(cv).getPropertyValue('--cv-photo-focus').trim() || '50% 50%')
      .split(/\s+/).map(v => parseFloat(v) / 100);
    const d = f.width;
    const inCircle = cover(d, d, ratio);           // the cv's crop: covered, then zoomed about the focus point
    const zoomed = {
      left:   fx * d + (inCircle.left - fx * d) * zoom,
      top:    fy * d + (inCircle.top  - fy * d) * zoom,
      width:  inCircle.width  * zoom,
      height: inCircle.height * zoom,
    };
    const inFrame = cover(to.width, to.height, ratio);
    const px = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, `${v}px`]));
    const timing = {
      duration: ms(root, '--cvm-fly-dur'),
      delay: ms(root, '--cvm-fly-delay'),
      easing: getComputedStyle(root).getPropertyValue('--cvm-ease').trim() || 'ease-in-out',
      fill: 'both',
    };
    s.flights.push(
      fly.animate([
        { ...px({ left: f.left - r.left, top: f.top - r.top, width: d, height: d }), borderRadius: `${d / 2}px` },
        { ...px({ left: to.left - r.left, top: to.top - r.top, width: to.width, height: to.height }), borderRadius: toRadius },
      ], timing),
      flyImg.animate([px(zoomed), px(inFrame)], timing),
    );

    /* 6. settle into the finished passport */
    const end = Math.max(
      ms(root, '--cvm-dur'),
      ms(root, '--cvm-fly-delay') + ms(root, '--cvm-fly-dur'),
      ms(root, '--cvm-reveal-delay') + ms(root, '--cvm-reveal-dur'),
    );
    s.timers.push(setTimeout(() => toDone(s), end + 30));
  }

  /* ---- setup, once per cv ---- */
  function setup(root) {
    if (all.has(root)) return all.get(root);
    const source = [...document.querySelectorAll('template.hiw-step__animation')]
      .map(t => t.content.querySelector('[data-passport]')).find(Boolean);
    if (!source) return null;

    /* a copy of step 02's passport: decorative here (the cv-morph carries the description),
       and not a [data-passport], so step 02's hand-over script leaves it alone */
    const frame = source.closest('.passport-frame').cloneNode(true);
    const passport = frame.querySelector('.passport');
    passport.removeAttribute('data-passport');
    passport.removeAttribute('role');
    passport.removeAttribute('aria-label');
    frame.setAttribute('aria-hidden', 'true');
    root.prepend(frame);                           // under the cv

    const cvPhoto = root.querySelector('.cv-card__photo');
    const fly = document.createElement('span');
    fly.className = 'cv-fly';
    fly.setAttribute('aria-hidden', 'true');
    const flyImg = cvPhoto.querySelector('img').cloneNode();
    flyImg.removeAttribute('width');
    flyImg.removeAttribute('height');
    fly.append(flyImg);
    root.append(fly);

    const s = {
      root, passport, fly, flyImg, cvPhoto,
      cv: root.querySelector('.cv-card'),
      slot: root.closest('.hiw-anim'),
      running: false, visible: false, phase: 'idle',
      timers: [], flights: [], leave: 0,
    };
    all.set(root, s);
    if (seen) seen.observe(root); else s.visible = true;
    if (reduce.matches) toDone(s); else toCv(s);
    return s;
  }

  /* on screen? (and pause the border while it isn't) */
  const seen = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(e => {
    const s = all.get(e.target);
    if (!s) return;
    s.visible = e.isIntersecting && e.intersectionRatio >= VISIBLE_AT;
    s.root.classList.toggle('is-offscreen', !e.isIntersecting);
    update(s);
  }), { threshold: [0, VISIBLE_AT, 1] }) : null;

  const statesIn = e => (e.target.querySelectorAll ? [...e.target.querySelectorAll('[data-cv-morph]')] : [])
    .map(root => all.get(root) || setup(root)).filter(Boolean);

  document.addEventListener('hiw:mount', e => statesIn(e));

  document.addEventListener('hiw:play', e => statesIn(e).forEach(s => {
    clearTimeout(s.leave);
    s.running = true;
    if (!reduce.matches) toCv(s);                  // every visit starts from the cv
    update(s);
  }));

  document.addEventListener('hiw:pause', e => statesIn(e).forEach(s => {
    s.running = false;
    clearTimeout(s.leave);
    const slot = s.slot;
    const panel = slot && slot.parentElement;
    const next = panel && panel.classList.contains('hiw-panel') &&
      panel.querySelector(`.hiw-anim[data-step="${+slot.dataset.step + 1}"]`);
    const nextPassport = next && next.classList.contains('is-active') && next.querySelector('[data-passport]');

    if (s.phase === 'done' && nextPassport && !reduce.matches) {
      /* on to step 02 with the passport complete: swap in one frame, border carrying on */
      const from = borderOf(s.passport.querySelector('.passport__page'));
      if (from) pages(nextPassport).forEach(pg => { const a = borderOf(pg); if (a) a.currentTime = from.currentTime; });
      slot.classList.add('is-snap');
      next.classList.add('is-snap');
      frames(2, () => { slot.classList.remove('is-snap'); next.classList.remove('is-snap'); });
      toCv(s);                                     // hidden already: ready for the next visit
      return;
    }

    clear(s);
    if (s.phase === 'hold') s.phase = 'idle';
    /* let step 01 fade out as it is, then go back to the cv */
    s.leave = setTimeout(() => { if (!s.running && !reduce.matches) toCv(s); }, LEAVE_MS);
  }));

  /* switching reduced motion on or off mid-way */
  reduce.addEventListener('change', () => all.forEach(s => (reduce.matches ? toDone(s) : (toCv(s), update(s)))));
})();
