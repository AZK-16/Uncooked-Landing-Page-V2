/* ============================================================
   how it works — one active step drives everything.

   side by side (≥721px): scrolling through the pinned track sets the
   active step. that one state opens the step, fills the progress
   lines, marks the button with aria-current and swaps the panel.
   there are no timers: nothing moves unless you scroll or click.

   phone (≤720px): every step is open, so there's no active step.
   each step's animation sits under its own text and runs while
   it's on screen.

   animations: each step's <template class="hiw-step__animation">
   in index.html. a template's contents don't load until they're
   used, so an animation is only fetched when its step is active
   or next (side by side) or about to scroll into view (phone).
   anything inside a slot can follow along by listening on the
   section:
     hiw:mount   the animation was just added to the page
     hiw:play    its step is now the one on screen
     hiw:pause   it isn't any more (also: always paused with reduced motion)
   event.detail.step is the step index (0–4), event.target its slot.
   <video> elements are played and paused for you, and css animations
   inside a slot are paused whenever it isn't playing.
   ============================================================ */

(() => {
  /* ---- settings ---- */
  const SIDE_BY_SIDE  = '(min-width: 721px)';   // must match css/sections/how-it-works.css
  const PRELOAD       = 1;                      // side by side: load animations this many steps either side of the active one
  const PHONE_PRELOAD = '300px 0px';            // phone: load an animation this far before it scrolls into view
  const PHONE_PLAY_AT = .5;                     // phone: start an animation once this much of its frame is on screen
  const CTA_GAP       = { min: 64, vh: .11, max: 112 };   // space between the cta and the first step (tablet)
  const CTA_GAP_DESKTOP = { min: 52, vh: .075, max: 80 }; // the same, on desktop (wider than DESKTOP)
  const DESKTOP       = '(min-width: 1101px)';  // must match the tablet breakpoint in the css
  const CLICK_INTO    = .04;                    // clicking a step lands this far into its stretch (0–1)

  const section = document.querySelector('.hiw');
  if (!section) return;
  const track = section.querySelector('.hiw-track');
  const stage = section.querySelector('.hiw-stage');
  const wrap  = stage.querySelector('.hiw-wrap');
  const panel = section.querySelector('.hiw-panel');

  const wide   = matchMedia(SIDE_BY_SIDE);
  const desktop = matchMedia(DESKTOP);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const navH = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nav-h')) || 0;
  const span = () => track.offsetHeight - stage.offsetHeight;

  /* ---- one record per step ---- */
  const steps = [...section.querySelectorAll('.hiw-step')].map((el, i) => {
    const slot = document.createElement('div');
    slot.className = 'hiw-anim';
    slot.dataset.step = i;
    return {
      el, slot,
      btn:      el.querySelector('.hiw-step__btn'),
      host:     el.querySelector('.hiw-step__media'),
      template: el.querySelector('template.hiw-step__animation'),
      mounted: false, running: false,
      near: false, seen: false,    // phone: about to scroll in / on screen
    };
  });
  const N = steps.length;
  if (!N || !panel) return;

  let active = -1;   // the shared state: index of the active step, -1 when none (phone)

  /* ---- animation slots ---- */

  /* panel when side by side, the step's own frame on phones — never both */
  function place() {
    steps.forEach(s => (wide.matches ? panel : s.host).append(s.slot));
  }

  function mount(s, i) {
    if (s.mounted || !s.template) return;
    s.mounted = true;
    s.slot.append(s.template.content.cloneNode(true));
    s.slot.dispatchEvent(new CustomEvent('hiw:mount', { bubbles: true, detail: { step: i } }));
  }

  function setRunning(s, i, run) {
    /* moving a slot between panel and frame pauses its videos, so re-play even if unchanged */
    s.slot.querySelectorAll('video').forEach(v => { run ? v.play().catch(() => {}) : v.pause(); });
    if (s.running === run) return;
    s.running = run;
    s.slot.classList.toggle('is-running', run);
    s.slot.dispatchEvent(new CustomEvent(run ? 'hiw:play' : 'hiw:pause', { bubbles: true, detail: { step: i } }));
  }

  /* load what's needed, run only what's on screen */
  function syncAnimations() {
    steps.forEach((s, i) => {
      const need = wide.matches ? Math.abs(i - active) <= PRELOAD : s.near;
      const show = wide.matches ? i === active : s.seen;
      if (need) mount(s, i);
      setRunning(s, i, s.mounted && show && !reduce.matches);
    });
  }

  /* ---- the active step ---- */
  function setActive(i) {
    if (i === active) return;
    active = i;
    steps.forEach((s, k) => {
      const on = k === i;
      s.el.classList.toggle('is-active', on);
      s.slot.classList.toggle('is-active', on);
      if (on) s.btn.setAttribute('aria-current', 'step');
      else s.btn.removeAttribute('aria-current');
    });
    syncAnimations();
  }

  /* side by side: scroll position → active step + progress lines */
  function update() {
    if (!wide.matches) return;
    const t = Math.min(Math.max((navH() - track.getBoundingClientRect().top) / span(), 0), 1);
    const pos = t * N;
    const i = Math.min(N - 1, Math.floor(pos));

    /* lines: done = full, current = how far through it, next = empty */
    steps.forEach((s, k) => {
      const fill = k < i ? 1 : k > i ? 0 : Math.min(pos - i, 1);
      s.el.style.setProperty('--fill', fill.toFixed(3));
    });
    setActive(i);
  }

  /* the stage centres its content, which leaves empty space above and below it.
     pull the track up by that much (minus the gap we want under the cta),
     so the steps start close to the cta but are centred once pinned, and let
     the next section move up into the empty space under the last step */
  function fitGap() {
    if (!wide.matches) { track.style.marginTop = track.style.marginBottom = ''; return; }
    const empty = Math.max((stage.clientHeight - wrap.offsetHeight) / 2, 0);
    const g = desktop.matches ? CTA_GAP_DESKTOP : CTA_GAP;
    const gap = Math.min(Math.max(innerHeight * g.vh, g.min), g.max);
    track.style.marginTop = `${Math.round(gap - empty)}px`;
    track.style.marginBottom = `${-Math.round(empty)}px`;
  }

  /* switching layout: move the slots, drop the active step on phones */
  function layout() {
    place();
    if (!wide.matches) setActive(-1);
    fitGap();
    update();
    syncAnimations();
  }

  /* ---- input ---- */

  /* a step's button takes you to that step — the same place scrolling would */
  steps.forEach((s, k) => s.btn.addEventListener('click', () => {
    const behavior = reduce.matches ? 'auto' : 'smooth';
    if (!wide.matches) { s.el.scrollIntoView({ behavior, block: 'start' }); return; }
    const top = scrollY + track.getBoundingClientRect().top - navH() + ((k + CLICK_INTO) / N) * span();
    scrollTo({ top, behavior });
  }));

  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { update(); ticking = false; });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { fitGap(); onScroll(); });
  addEventListener('load', () => { fitGap(); update(); });
  wide.addEventListener('change', layout);
  reduce.addEventListener('change', syncAnimations);

  /* phone: watch each step's frame — one observer to load early, one for on screen */
  if ('IntersectionObserver' in window) {
    /* "on screen" = at least PHONE_PLAY_AT of the frame is visible, or it fills that much
       of the screen (a frame taller than the screen can never be half visible) */
    const enough = e => e.isIntersecting && (e.intersectionRatio >= PHONE_PLAY_AT ||
      (e.rootBounds && e.intersectionRect.height >= e.rootBounds.height * PHONE_PLAY_AT));
    const fine = [...Array(21)].map((_, k) => k / 20);   // re-check every 5% of visibility
    const watch = (key, rootMargin, test, threshold) => new IntersectionObserver(entries => {
      entries.forEach(e => { steps.find(s => s.host === e.target)[key] = test(e); });
      if (!wide.matches) syncAnimations();
    }, { rootMargin, threshold });
    const nearIO = watch('near', PHONE_PRELOAD, e => e.isIntersecting, 0);
    const seenIO = watch('seen', '0px', enough, fine);
    steps.forEach(s => { nearIO.observe(s.host); seenIO.observe(s.host); });
  } else {
    steps.forEach(s => { s.near = s.seen = true; });
  }

  /* ---- start: switch to the scroll layout without animating into it ---- */
  section.classList.add('is-ready', 'is-settling');
  layout();
  requestAnimationFrame(() => requestAnimationFrame(() => section.classList.remove('is-settling')));
})();
