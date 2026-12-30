/* ============================================================
   passport — hands step 02's passport over to step 03's message card.
   styles + timings: css/components/passport.css

   side by side, the how it works panel normally cross-fades one step's
   animation into the next. going from the passport to a message card
   (step 02 → 03) it does this instead:
     1. the passport stays on screen; the card waits, hidden
     2. the passport's contents and spine fade out while its outline
        (pastel border, white, rounded corners, shadow) reshapes to the
        card's size and position
     3. the card, now drawn exactly the same, takes its place in one frame;
        its messages then appear as usual, held back by the hand-over's
        length (data-hold, js/components/message-thread.js)
   the card's border gradient is set to where the passport's had got to,
   so it carries on rather than restarting.
   carry on past step 03 before the card takes over and it fades out like any
   other step. its timings run on the shared playback clock
   (js/components/hiw-clock.js), so the pause button freezes the hand-over.
   phones (each step has its own frame) and reduced motion: no hand-over.

   the verified stamp: each time step 02 plays, it starts without it and
   stamps it on (.is-verified) --pp-verified-delay later, its last moment;
   it then stays until the step comes round again (it fades with the rest
   of the contents in the hand-over). timed on the same clock, so it waits
   while the demo is paused, off screen or in a hidden tab; the stamping
   itself is a css animation, frozen with the section's others.
   reduced motion: stamped from the start, without the animation.

   driven by the how it works controller (js/sections/how-it-works.js):
   it pauses the step being left (hiw:pause) just before it plays the new
   one (hiw:play), and marks the new step's slot .is-active first.
   the passport never moves otherwise; its border turns only while step 02
   is on screen, paused like every other animation in the panel.
   must load before js/sections/how-it-works.js.
   ============================================================ */

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = window.hiwClock;   /* shared playback clock (js/components/hiw-clock.js): pauses with the section */
  const SIZE_VARS = ['--pp-w', '--pp-h', '--pp-dx', '--pp-dy'];
  const LEAVE_MS = 500;   // a little longer than the panel's cross-fade (--swap-dur in how-it-works.css)

  let h = null;           // the hand-over in progress, if any

  const ms = (el, name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
  const total = passport => ms(passport, '--pp-merge-delay') + ms(passport, '--pp-merge-dur');
  const borderOf = el => el && el.getAnimations().find(a => a.animationName === 'msg-border');
  const frames = (n, fn) => requestAnimationFrame(() => (n > 1 ? frames(n - 1, fn) : fn()));

  /* the book's target: the card's size, and how far its centre is from the passport's */
  function fit({ passport, card }) {
    const p = passport.getBoundingClientRect();
    const c = card.getBoundingClientRect();
    passport.style.setProperty('--pp-w',  `${c.width}px`);
    passport.style.setProperty('--pp-h',  `${c.height}px`);
    passport.style.setProperty('--pp-dx', `${c.left + c.width / 2 - (p.left + p.width / 2)}px`);
    passport.style.setProperty('--pp-dy', `${c.top + c.height / 2 - (p.top + p.height / 2)}px`);
  }

  /* ---- the verified stamp ---- */
  function stamp(passport) {
    clock.clearTimeout(passport.stampTimer);
    if (reduce.matches) { passport.classList.add('is-verified'); return; }
    passport.classList.remove('is-verified');        // every visit starts without it
    passport.stampTimer = clock.setTimeout(() => passport.classList.add('is-verified'), ms(passport, '--pp-verified-delay'));
  }

  /* back to the open passport, instantly (it's hidden by now) */
  function reset(passport) {
    clock.clearTimeout(passport.ppTimer);
    passport.classList.remove('is-morphing', 'is-merged');
    SIZE_VARS.forEach(v => passport.style.removeProperty(v));
  }

  /* back to the open passport, animated: the shape opens out, then the contents return */
  function unmerge(passport) {
    clock.clearTimeout(passport.ppTimer);
    passport.classList.add('is-morphing');
    passport.classList.remove('is-merged');
    SIZE_VARS.forEach(v => passport.style.removeProperty(v));
    passport.ppTimer = clock.setTimeout(() => passport.classList.remove('is-morphing'), total(passport));
  }

  function stop(mine) {
    clock.clearTimeout(mine.timer);
    if (mine.ro) mine.ro.disconnect();
    if (mine.thread) delete mine.thread.dataset.hold;
    if (h === mine) h = null;
  }

  function begin(slot, next) {
    if (h) stop(h);
    const passport = slot.querySelector('[data-passport]');
    const card = next.querySelector('.msg-card');
    const thread = next.querySelector('[data-message-thread]');
    const length = total(passport);
    const mine = h = { slot, next, passport, card, thread, timer: 0, ro: null };

    clock.clearTimeout(passport.ppTimer);
    slot.classList.add('is-handing-over');
    next.classList.add('is-waiting');
    if (thread) thread.dataset.hold = length;   // read when the card plays, a moment from now

    /* wait a couple of frames: the card's height can still settle as the next step loads */
    frames(2, () => {
      if (h !== mine) return;
      fit(mine);
      passport.classList.add('is-morphing', 'is-merged');
      const from = borderOf(passport.querySelector('.passport__page'));
      const to = borderOf(card);
      if (from && to) to.currentTime = from.currentTime;   // the same keyframes and length, so the same angle
      if ('ResizeObserver' in window) { mine.ro = new ResizeObserver(() => fit(mine)); mine.ro.observe(card); }
      mine.timer = clock.setTimeout(() => swap(mine), length);
    });
  }

  /* the outline now matches the card: show the card, hide the passport, in the same frame */
  function swap(mine) {
    if (h !== mine) return;
    stop(mine);
    const { slot, next, passport } = mine;
    slot.classList.add('is-snap');
    next.classList.add('is-snap');
    next.classList.remove('is-waiting');
    slot.classList.remove('is-handing-over');
    frames(2, () => {
      slot.classList.remove('is-snap');
      next.classList.remove('is-snap');
      if (!slot.classList.contains('is-active')) reset(passport);
    });
  }

  /* scrolled back to step 02 before the card took over */
  function back(mine) {
    stop(mine);
    mine.slot.classList.remove('is-handing-over');
    mine.next.classList.remove('is-waiting');
    unmerge(mine.passport);
  }

  /* carried on past step 03 before the card took over: let the passport fade out as usual */
  function leave(mine) {
    stop(mine);
    const { slot, next, passport } = mine;
    next.classList.remove('is-waiting');
    slot.classList.remove('is-handing-over');
    passport.ppTimer = clock.setTimeout(() => { if (!slot.classList.contains('is-active')) reset(passport); }, LEAVE_MS);
  }

  document.addEventListener('hiw:pause', e => {
    const slot = e.target;
    const own = slot.querySelector && slot.querySelector('[data-passport]');
    if (own) clock.clearTimeout(own.stampTimer);    // left before the stamp: it doesn't land on the way out
    if (h && slot === h.next) { leave(h); return; }
    if (reduce.matches || !slot.querySelector || !slot.querySelector('[data-passport]')) return;
    const panel = slot.parentElement;
    if (!panel || !panel.classList.contains('hiw-panel')) return;   // phones: no panel, no hand-over
    const next = panel.querySelector(`.hiw-anim[data-step="${+slot.dataset.step + 1}"]`);
    if (next && next.classList.contains('is-active') && next.querySelector('.msg-card')) begin(slot, next);
  });

  document.addEventListener('hiw:mount', e => {
    const passport = e.target.querySelector && e.target.querySelector('[data-passport]');
    if (passport && reduce.matches) passport.classList.add('is-verified');
  });

  document.addEventListener('hiw:play', e => {
    const passport = e.target.querySelector && e.target.querySelector('[data-passport]');
    if (!passport) return;
    stamp(passport);
    if (h && h.slot === e.target) back(h);
    else if (passport.classList.contains('is-merged')) unmerge(passport);
  });

  /* switching reduced motion on mid-way: drop everything back to the open passport */
  reduce.addEventListener('change', () => {
    if (h) { const m = h; stop(m); m.slot.classList.remove('is-handing-over'); m.next.classList.remove('is-waiting'); }
    document.querySelectorAll('[data-passport]').forEach(p => {
      reset(p);
      if (reduce.matches) { clock.clearTimeout(p.stampTimer); p.classList.add('is-verified'); }
    });
  });
})();
