/* ============================================================
   message thread — reveals an illustrative chat one message at a time.
   styles + colours: css/components/message-thread.css

   driven by the how it works controller (js/sections/how-it-works.js),
   which fires events from the slot that holds the thread:
     hiw:mount  → hide the messages (space stays reserved), ready to play
     hiw:play   → start from an empty card and reveal each message in turn
     hiw:pause  → stop: cancel pending messages and hide them again, so the
                  conversation replays next time its step comes round
   the reveals are timed on the shared playback clock (js/components/hiw-clock.js),
   so the pause button freezes them mid-conversation and play carries on.
   nothing loops; once the last message is in, everything stays.
   with reduced motion every message just shows.
   every child of the thread is revealed in order (bubbles, the recording
   bar…), except .msg--carried ones, which are on show from the start.
   a thread can set its own timing (ms): data-first-delay (before the first
   message), data-pause-min / data-pause-max (the range for the automatic
   pauses), and any item can set the exact pause after it with data-pause.
   data-hold (ms) adds to the first delay once, then is removed: the step 02
   passport (js/components/passport.js) sets it on the step 03 thread so its
   messages wait until the card has taken over from the passport.
   cards that share a how it works panel are kept the same height (the
   tallest), so the card doesn't change size as one conversation becomes
   the next; shorter conversations sit centred in it.
   must load before js/sections/how-it-works.js.
   ============================================================ */

(() => {
  /* ---- timings (ms) ---- */
  const FIRST_DELAY   = 450;   // card on screen before the first message appears
  const PAUSE_MIN     = 800;   // pause after a message has finished appearing…
  const PAUSE_MAX     = 1200;  // …longer for longer messages, within these limits (per thread: data-pause-min / -max)
  const PAUSE_BASE    = 400;
  const PAUSE_PER_CHAR = 6;
  /* the fade-in itself: --msg-enter-dur in the css */

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clock = window.hiwClock;
  const timers = new WeakMap();

  const enterDur = thread =>
    (parseFloat(getComputedStyle(thread).getPropertyValue('--msg-enter-dur')) || 300);
  const items = thread => [...thread.children].filter(el => !el.classList.contains('msg--carried'));

  function cancel(thread) {
    (timers.get(thread) || []).forEach(id => clock.clearTimeout(id));
    timers.set(thread, []);
  }

  /* hidden and ready (or, with reduced motion, simply all shown) */
  function reset(thread) {
    cancel(thread);
    items(thread).forEach(m => m.classList.remove('is-shown'));
    thread.classList.toggle('is-armed', !reduce.matches);
  }

  function play(thread) {
    reset(thread);
    if (reduce.matches) return;
    const enter = enterDur(thread);
    const min = +thread.dataset.pauseMin || PAUSE_MIN;
    const max = +thread.dataset.pauseMax || PAUSE_MAX;
    const pending = [];
    let t = (+thread.dataset.firstDelay || FIRST_DELAY) + (+thread.dataset.hold || 0);
    delete thread.dataset.hold;
    items(thread).forEach(m => {
      pending.push(clock.setTimeout(() => m.classList.add('is-shown'), t));
      const pause = m.dataset.pause ? +m.dataset.pause
        : Math.min(Math.max(PAUSE_BASE + m.textContent.trim().length * PAUSE_PER_CHAR, min), max);
      t += enter + pause;
    });
    timers.set(thread, pending);
  }

  /* one height for every card in a panel: the tallest one's natural height.
     cards elsewhere (each phone frame holds one) just fit their messages.
     a celebration card (step 05, css/components/pixel-field.css) keeps its own
     short height: it only starts at the shared height, read from --msg-shared-h */
  let queued = false;
  function equalise() {
    queued = false;
    const cards = [...document.querySelectorAll('.msg-card')]
      .filter(c => !c.closest('.msg-frame--celebrate'));
    cards.forEach(c => { c.style.minHeight = ''; });
    const groups = new Map();
    cards.forEach(c => {
      const panel = c.closest('.hiw-panel');
      if (panel) groups.set(panel, [...(groups.get(panel) || []), c]);
    });
    document.querySelectorAll('.hiw-panel').forEach(p => { if (!groups.has(p)) p.style.removeProperty('--msg-shared-h'); });
    groups.forEach((group, panel) => {
      const h = Math.max(...group.map(c => c.offsetHeight));
      group.forEach(c => { c.style.minHeight = `${h}px`; });
      panel.style.setProperty('--msg-shared-h', `${h}px`);
    });
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(equalise); } };
  /* frames change size on resize and when the layout moves them between panel and phone frames */
  const sizes = 'ResizeObserver' in window ? new ResizeObserver(queue) : null;
  if (document.fonts) document.fonts.ready.then(queue);

  const threadsIn = e => e.target.querySelectorAll ? e.target.querySelectorAll('[data-message-thread]') : [];
  document.addEventListener('hiw:mount', e => {
    threadsIn(e).forEach(reset);
    e.target.querySelectorAll('.msg-frame').forEach(f => sizes && sizes.observe(f));
    queue();
  });
  document.addEventListener('hiw:play',  e => threadsIn(e).forEach(play));
  document.addEventListener('hiw:pause', e => threadsIn(e).forEach(reset));

  /* switching reduced motion on mid-way: show everything */
  reduce.addEventListener('change', () => document.querySelectorAll('[data-message-thread]').forEach(reset));
})();
