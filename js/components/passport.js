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
   scroll back to step 02 mid-way and the passport opens out again; carry
   on past step 03 and it fades out like any other step.
   phones (each step has its own frame) and reduced motion: no hand-over.

   driven by the how it works controller (js/sections/how-it-works.js):
   it pauses the step being left (hiw:pause) just before it plays the new
   one (hiw:play), and marks the new step's slot .is-active first.
   the passport never moves otherwise; its border turns only while step 02
   is on screen, paused like every other animation in the panel.
   must load before js/sections/how-it-works.js.
   ============================================================ */

(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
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

  /* back to the open passport, instantly (it's hidden by now) */
  function reset(passport) {
    clearTimeout(passport.ppTimer);
    passport.classList.remove('is-morphing', 'is-merged');
    SIZE_VARS.forEach(v => passport.style.removeProperty(v));
  }

  /* back to the open passport, animated: the shape opens out, then the contents return */
  function unmerge(passport) {
    clearTimeout(passport.ppTimer);
    passport.classList.add('is-morphing');
    passport.classList.remove('is-merged');
    SIZE_VARS.forEach(v => passport.style.removeProperty(v));
    passport.ppTimer = setTimeout(() => passport.classList.remove('is-morphing'), total(passport));
  }

  function stop(mine) {
    clearTimeout(mine.timer);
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

    clearTimeout(passport.ppTimer);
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
      mine.timer = setTimeout(() => swap(mine), length);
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
    passport.ppTimer = setTimeout(() => { if (!slot.classList.contains('is-active')) reset(passport); }, LEAVE_MS);
  }

  document.addEventListener('hiw:pause', e => {
    const slot = e.target;
    if (h && slot === h.next) { leave(h); return; }
    if (reduce.matches || !slot.querySelector || !slot.querySelector('[data-passport]')) return;
    const panel = slot.parentElement;
    if (!panel || !panel.classList.contains('hiw-panel')) return;   // phones: no panel, no hand-over
    const next = panel.querySelector(`.hiw-anim[data-step="${+slot.dataset.step + 1}"]`);
    if (next && next.classList.contains('is-active') && next.querySelector('.msg-card')) begin(slot, next);
  });

  document.addEventListener('hiw:play', e => {
    const passport = e.target.querySelector && e.target.querySelector('[data-passport]');
    if (!passport) return;
    if (h && h.slot === e.target) back(h);
    else if (passport.classList.contains('is-merged')) unmerge(passport);
  });

  /* ---- size: side by side, the passport is as tall as the step 03 card it turns into ----
     its left edge lines up with the card's, so it's wider than the panel and runs past it
     to the right — never past the page's content edge (on narrow tablets that can stop it
     a little short of the card's height). phones: it just fills its frame (the css) */
  let sizing = false;
  function match() {
    sizing = false;
    document.querySelectorAll('[data-passport]').forEach(pp => {
      const slot = pp.closest('.hiw-anim');
      const panel = slot && slot.parentElement;
      const card = panel && panel.classList.contains('hiw-panel') &&
        panel.querySelector(`.hiw-anim[data-step="${+slot.dataset.step + 1}"] .msg-card`);
      if (!card || !card.offsetHeight) {
        pp.classList.remove('is-matched');
        pp.style.removeProperty('--pp-match-w');
        return;
      }
      const wrap = panel.parentElement;
      const edge = wrap.getBoundingClientRect().right - parseFloat(getComputedStyle(wrap).paddingRight);
      const room = edge - panel.getBoundingClientRect().left;
      const ratio = parseFloat(getComputedStyle(pp).getPropertyValue('--pp-ratio')) || 1.3;
      pp.style.setProperty('--pp-match-w', `${Math.min(card.offsetHeight * ratio, room)}px`);
      pp.classList.add('is-matched');
    });
  }
  const queueMatch = () => { if (!sizing) { sizing = true; requestAnimationFrame(match); } };
  /* the card's height settles as steps load (message-thread.js evens out the cards), and
     everything changes size on resize or when the layout moves the slots */
  const watch = 'ResizeObserver' in window ? new ResizeObserver(queueMatch) : null;
  document.addEventListener('hiw:mount', e => {
    if (watch && e.target.querySelectorAll) {
      e.target.querySelectorAll('.msg-card, .passport-frame').forEach(el => watch.observe(el));
    }
    queueMatch();
  });
  addEventListener('resize', queueMatch);

  /* switching reduced motion on mid-way: drop everything back to the open passport */
  reduce.addEventListener('change', () => {
    if (h) { const m = h; stop(m); m.slot.classList.remove('is-handing-over'); m.next.classList.remove('is-waiting'); }
    document.querySelectorAll('[data-passport]').forEach(reset);
  });
})();
