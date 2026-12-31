/* ============================================================
   how it works — one controller, one active step.

   side by side (≥721px): a self-playing demo. the step list on the left
   (the active step open, its progress line filling), the active step's
   animation in the panel on the right. the five steps play in turn,
   01 → 05, then round again, each for its own length (STEPS below).
   a pause / play button holds it; clicking a step's heading skips to it
   (it plays from its start, and playing carries on from there).

   phone (≤720px): a carousel moved by hand, no autoplay. one whole step
   at a time — its number (01/05), heading, description, animation and
   five dots — with previous / next arrows that loop round (back on 01
   goes to 05, forward on 05 goes to 01), or a sideways swipe (left =
   next, right = previous; up / down still scrolls the page). each
   step's animation plays when it's shown.

   one shared playback clock (js/components/hiw-clock.js) times
   everything: the step changes, the progress line and every animation's
   own sequence. it runs only while the section is on screen and the tab
   is visible (and, side by side, not paused), so holding it freezes all
   of it together and it carries on from the same moment. switching
   layout keeps the step; going back to side by side, its time carries on.
   nothing is scroll-driven, and it never moves focus or scrolls the page.

   reduced motion: every animation shows its finished state (the
   components handle that), with no sliding, fading or flowing colours,
   and the progress line moves in steps.

   animations: each step's <template class="hiw-step__animation"> in
   index.html, mounted once the section is near the screen. a component
   inside a slot follows along by listening on the section:
     hiw:mount   the animation was just added to the page
     hiw:play    its step is now the active one (start from the beginning)
     hiw:pause   it isn't any more (reset, ready for its next turn)
   event.detail.step is the step index (0–4), event.target its slot.
   the pause button doesn't send these: it freezes the clock and every
   css animation / transition in place instead.
   ============================================================ */

(() => {
  /* ---- settings: adjust here ---- */

  /* how long each step stays up (ms) = its animation's own length + time to read
     it in its finished state. about 31s round (was 41s; 31s and 51s before that). the change between steps:
     --swap-dur (side by side) and --slide-dur (phone) in css/sections/how-it-works.css */
  const STEPS = [
    { anim: 3000, read: 2000 },   // 01  the cv holds 1.9s, then turns into the passport (~1.1s)
    { anim: 1000, read: 3000 },   // 02  the passport (its border keeps turning)
    { anim: 5300, read: 3700 },   // 03  hand-over from the passport (~0.7s), then four messages one by one
    { anim: 4100, read: 3900 },   // 04  two messages and a voice note, then recording
    { anim: 2500, read: 2500 },   // 05  the pixels come in, then the two messages
  ];
  const VISIBLE_AT     = .35;            // share of the steps + panel on screen before it plays
  const SIDE_BY_SIDE   = '(min-width: 721px)';   // below this: the carousel. must match css/sections/how-it-works.css
  const LOAD_AHEAD     = '400px 0px';    // load the animations once the section is this close to the screen
  const REDUCED_STEPS  = 4;              // reduced motion: the progress line moves in this many steps
  const SWIPE_MIN      = 40;             // phone: px a finger must travel sideways to change step…
  const SWIPE_RATIO    = 1.5;            // …and this many times further sideways than up / down

  const LABEL_PAUSE  = 'Pause How It Works animation';
  const LABEL_RESUME = 'Resume How It Works animation';
  const TIP_PAUSE    = 'pause';          // the small tooltip on hover / keyboard focus (side by side)
  const TIP_PLAY     = 'play';

  const clock   = window.hiwClock;
  const section = document.querySelector('.hiw');
  if (!section || !clock) return;
  const panel  = section.querySelector('.hiw-panel');
  const area   = section.querySelector('.hiw-stage .hiw-wrap');   // the steps + the panel
  const toggle = section.querySelector('.hiw-play');
  const nav    = section.querySelector('.hiw-nav');
  const status = section.querySelector('[data-hiw-status]');

  const wide   = matchMedia(SIDE_BY_SIDE);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  /* ---- one record per step ---- */
  const steps = [...section.querySelectorAll('.hiw-step')].map((el, i) => {
    const slot = document.createElement('div');
    slot.className = 'hiw-anim';
    slot.dataset.step = i;
    const t = STEPS[i] || STEPS[STEPS.length - 1];
    return {
      el, slot,
      host:     el.querySelector('.hiw-step__media'),
      head:     el.querySelector('.hiw-step__head'),
      template: el.querySelector('template.hiw-step__animation'),
      ms:       t.anim + t.read,
      mounted: false, running: false, fill: -1,
    };
  });
  const N = steps.length;
  if (!N || !panel || !area) return;

  /* phone carousel dots: each step carries its own row under its animation, with its
     own dot filled, so the dots sit right under every animation and fade with the step
     (decorative: each step says "step n of 5" itself). hidden side by side (css) */
  steps.forEach((s, i) => {
    const row = document.createElement('div');
    row.className = 'hiw-dots';
    row.setAttribute('aria-hidden', 'true');
    for (let k = 0; k < N; k++) {
      const dot = document.createElement('span');
      if (k === i) dot.className = 'is-active';
      row.append(dot);
    }
    s.el.append(row);
  });

  /* ---- the shared state ---- */
  let active    = -1;      // the active step
  let stepStart = 0;       // clock time it became active
  let stepTimer = 0;       // the clock timer that moves on to the next one (side by side only)
  let parked    = 0;       // how far through the active step it was when the layout went to the phone one
  let userPaused = false;  // the visitor pressed pause: stays until they press play
  let inView    = false;   // enough of the section on screen
  let tabShown  = !document.hidden;
  let frozen    = [];      // transitions / scripted animations paused with the clock

  /* ---- animation slots ---- */

  /* panel when side by side, the step's own frame on phones — never both */
  function place() {
    steps.forEach(s => (wide.matches ? panel : s.host).append(s.slot));
    steps.forEach(s => { if (s.running) s.slot.querySelectorAll('video').forEach(v => v.play().catch(() => {})); });
  }

  function mount(s, i) {
    if (s.mounted || !s.template) return;
    s.mounted = true;
    s.slot.append(s.template.content.cloneNode(true));
    s.slot.dispatchEvent(new CustomEvent('hiw:mount', { bubbles: true, detail: { step: i } }));
  }

  function setRunning(s, i, run) {
    s.slot.querySelectorAll('video').forEach(v => { run ? v.play().catch(() => {}) : v.pause(); });
    if (s.running === run) return;
    s.running = run;
    s.slot.classList.toggle('is-running', run);
    s.slot.dispatchEvent(new CustomEvent(run ? 'hiw:play' : 'hiw:pause', { bubbles: true, detail: { step: i } }));
  }

  /* the step being left pauses first (the passport's hand-over to step 03
     reads the new step in its pause handler), then the new one plays */
  function syncAnimations() {
    steps.forEach((s, i) => { if (i !== active) setRunning(s, i, false); });
    steps.forEach((s, i) => { if (i === active && s.mounted) setRunning(s, i, true); });
  }

  /* ---- the active step ---- */
  function go(i) {
    active = i;
    stepStart = clock.now();
    parked = 0;
    schedule();

    steps.forEach((s, k) => {
      const on = k === i;
      s.el.classList.toggle('is-active', on);
      s.slot.classList.toggle('is-active', on);
      if (on) s.el.setAttribute('aria-current', 'step');   // silent: no live region, nothing announced
      else s.el.removeAttribute('aria-current');
    });
    paint();
    syncAnimations();
  }

  /* autoplay, side by side only: on to the next step once this one's time is up */
  function schedule() {
    clock.clearTimeout(stepTimer);
    if (!wide.matches || active < 0) return;
    const left = steps[active].ms - (clock.now() - stepStart);
    stepTimer = clock.setTimeout(() => go((active + 1) % N), Math.max(0, left));
  }

  /* progress lines (side by side): done = full, active = how far through, next = empty */
  function paint() {
    if (!wide.matches || active < 0) return;
    let p = Math.min(Math.max((clock.now() - stepStart) / steps[active].ms, 0), 1);
    if (reduce.matches) p = Math.floor(p * REDUCED_STEPS) / REDUCED_STEPS;
    steps.forEach((s, k) => {
      const fill = k < active ? 1 : k > active ? 0 : Math.round(p * 1000) / 1000;
      if (fill === s.fill) return;
      s.fill = fill;
      s.el.style.setProperty('--fill', fill);
    });
  }
  clock.onFrame(paint);

  /* ---- playing / held ---- */

  /* plays only when the visitor hasn't paused, the section is on screen and the tab is visible.
     held: the clock stops (so no step changes or timed reveals), css animations pause (.is-held,
     how-it-works.css), and any transition or scripted animation part-way through is paused
     exactly where it is, then carried on from there */
  function apply() {
    const play = (!userPaused || !wide.matches) && inView && tabShown;   /* the pause button is side by side only */
    if (play === clock.playing) return;
    section.classList.toggle('is-held', !play);
    if (play) {
      frozen.forEach(a => { if (a.playState === 'paused') a.play(); });
      frozen = [];
      clock.play();
    } else {
      clock.pause();
      frozen = section.getAnimations
        ? section.getAnimations({ subtree: true })
            .filter(a => a.playState === 'running' && !(window.CSSAnimation && a instanceof CSSAnimation))
        : [];
      frozen.forEach(a => a.pause());
    }
    paint();
  }

  /* the button: the same element throughout, only its icon, label and tooltip change */
  function setUserPaused(on) {
    userPaused = on;
    toggle.classList.toggle('is-paused', on);
    toggle.setAttribute('aria-label', on ? LABEL_RESUME : LABEL_PAUSE);
    toggle.dataset.tip = on ? TIP_PLAY : TIP_PAUSE;
    apply();
  }
  if (toggle) {
    toggle.hidden = false;   // it only works with the script, so it starts hidden
    toggle.addEventListener('click', () => setUserPaused(!userPaused));
  }

  /* on screen? "enough" = VISIBLE_AT of the area, or that share of the screen filled by it
     (on a phone the carousel can be taller than the screen) */
  if ('IntersectionObserver' in window) {
    const enough = e => e.isIntersecting && (e.intersectionRatio >= VISIBLE_AT ||
      (e.rootBounds && e.intersectionRect.height >= e.rootBounds.height * VISIBLE_AT));
    new IntersectionObserver(([e]) => { inView = enough(e); apply(); },
      { threshold: [...Array(21)].map((_, k) => k / 20) }).observe(area);
    const loader = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      loader.disconnect();
      steps.forEach(mount);
      syncAnimations();
    }, { rootMargin: LOAD_AHEAD });
    loader.observe(section);
  } else {
    inView = true;
    steps.forEach(mount);
  }
  document.addEventListener('visibilitychange', () => { tabShown = !document.hidden; apply(); });

  /* ---- skipping to a step (side by side only) ----
     each heading acts as a button there: click, Enter or Space plays that step from
     its start (a paused demo plays again — the visitor chose a step to watch).
     in the phone carousel they're plain headings: no step navigation, nothing
     focusable in the hidden steps */
  function setSkippable() {
    steps.forEach(s => {
      if (!s.head) return;
      if (wide.matches) { s.head.setAttribute('role', 'button'); s.head.tabIndex = 0; }
      else { s.head.removeAttribute('role'); s.head.removeAttribute('tabindex'); }
    });
  }
  function skipTo(k) {
    if (!wide.matches) return;
    if (userPaused && toggle) setUserPaused(false);
    go(k);
  }
  steps.forEach((s, k) => {
    if (!s.head) return;
    s.head.addEventListener('click', () => skipTo(k));
    s.head.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();   // Space: no page scroll
      skipTo(k);
    });
  });

  /* ---- phone carousel: previous / next, looping round ----
     the step it lands on plays its animation from the start, and is announced
     (politely) for screen readers. focus stays on the arrow */
  function stepBy(d) {
    go((active + d + N) % N);
    if (status) {
      const label = steps[active].el.querySelector('.hiw-step__label');
      status.textContent = `step ${active + 1} of ${N}${label ? `: ${label.textContent.trim()}` : ''}`;
    }
  }
  if (nav) {
    nav.hidden = false;   // it only works with the script, so it starts hidden
    nav.querySelector('[data-hiw-prev]').addEventListener('click', () => stepBy(-1));
    nav.querySelector('[data-hiw-next]').addEventListener('click', () => stepBy(1));
  }

  /* swiping (touch / pen, phone only): decided when the finger lifts. the steps only
     take sideways gestures (touch-action: pan-y in the css), so the page still scrolls
     normally up and down */
  const swipeArea = section.querySelector('.hiw-steps');
  let swipe = null;
  swipeArea.addEventListener('pointerdown', e => {
    swipe = (!wide.matches && e.pointerType !== 'mouse' && e.isPrimary)
      ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  });
  swipeArea.addEventListener('pointerup', e => {
    if (!swipe || e.pointerId !== swipe.id) return;
    const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
    swipe = null;
    if (Math.abs(dx) >= SWIPE_MIN && Math.abs(dx) >= Math.abs(dy) * SWIPE_RATIO) stepBy(dx < 0 ? 1 : -1);
  });
  swipeArea.addEventListener('pointercancel', () => { swipe = null; });   // the page took it (a scroll)

  /* switching layout (resize, rotation): the same step carries on. to the phone: autoplay
     stops (its time so far is kept); back to side by side: it carries on from there */
  wide.addEventListener('change', () => {
    if (wide.matches) stepStart = clock.now() - parked;
    else parked = clock.now() - stepStart;
    place();
    setSkippable();
    schedule();
    apply();
    steps.forEach(s => { s.fill = -1; });
    paint();
  });
  reduce.addEventListener('change', () => { steps.forEach(s => { s.fill = -1; }); paint(); });

  /* ---- start: held until the section is on screen, laid out without animating into it ---- */
  section.classList.add('is-ready', 'is-settling', 'is-held');
  place();
  setSkippable();
  go(0);
  syncAnimations();
  apply();
  requestAnimationFrame(() => requestAnimationFrame(() => section.classList.remove('is-settling')));
})();
